package com.rooksacrifice.online;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.*;

/** Introduces players to each other and relays their messages over the local network. Plain Java. */
public class LanServer {
    public static final int PORT = 8765;
    private ServerSocket server;
    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private static final Pattern DST = Pattern.compile("\"dst\":\"([A-Za-z0-9 _-]{1,64})\"");

    public synchronized void start() throws IOException {
        if (server != null && !server.isClosed()) return;
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress(PORT));
        server = s;
        daemon(() -> {
            while (!s.isClosed()) {
                try { Socket sock = s.accept(); daemon(() -> serve(sock)); } catch (IOException e) { break; }
            }
        });
    }

    public synchronized void stop() {
        try { if (server != null) server.close(); } catch (IOException ignored) {}
        for (Client c : clients.values()) c.close();
        clients.clear();
        server = null;
    }

    private static void daemon(Runnable r) { Thread t = new Thread(r); t.setDaemon(true); t.start(); }

    /** IPv4 addresses friends can type, Wi-Fi and hotspot first. */
    public static List<String> addresses() {
        List<String> first = new ArrayList<>(), rest = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String name = n.getName();
                if (name.startsWith("rmnet") || name.startsWith("ccmni") || name.startsWith("tun") || name.startsWith("dummy")) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan") ? first : rest).add(a.getHostAddress());
                }
            }
        } catch (SocketException ignored) {}
        first.addAll(rest);
        return first;
    }

    private static class Client {
        final Socket sock; final OutputStream out; String id;
        Client(Socket s) throws IOException { sock = s; out = new BufferedOutputStream(s.getOutputStream()); }
        synchronized void frame(int op, byte[] data) {
            try {
                out.write(0x80 | op);
                if (data.length < 126) out.write(data.length);
                else if (data.length < 65536) { out.write(126); out.write(data.length >> 8); out.write(data.length); }
                else { out.write(127); for (int i = 7; i >= 0; i--) out.write((int) ((long) data.length >> (8 * i))); }
                out.write(data);
                out.flush();
            } catch (IOException e) { close(); }
        }
        void send(String text) { frame(1, text.getBytes(StandardCharsets.UTF_8)); }
        void close() { try { sock.close(); } catch (IOException ignored) {} }
    }

    // java.util.Base64 is missing before Android 8
    private static String base64(byte[] d) {
        String abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int n = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0);
            b.append(abc.charAt(n >> 18)).append(abc.charAt(n >> 12 & 63))
             .append(i + 1 < d.length ? abc.charAt(n >> 6 & 63) : '=').append(i + 2 < d.length ? abc.charAt(n & 63) : '=');
        }
        return b.toString();
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0 || b.length() > 4096) throw new EOFException();
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    private void serve(Socket sock) {
        Client c = null;
        try {
            sock.setTcpNoDelay(true);
            DataInputStream in = new DataInputStream(new BufferedInputStream(sock.getInputStream()));
            String request = line(in), key = null;
            for (String h; !(h = line(in)).isEmpty(); )
                if (h.toLowerCase(Locale.ROOT).startsWith("sec-websocket-key:")) key = h.substring(18).trim();
            Matcher m = Pattern.compile("[?&]id=([^& ]+)").matcher(request);
            if (key == null || !m.find()) { sock.close(); return; }
            c = new Client(sock);
            c.id = URLDecoder.decode(m.group(1), "UTF-8");
            if (!c.id.matches("[A-Za-z0-9 _-]{1,64}")) { sock.close(); return; }
            byte[] sha = MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII));
            c.out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "
                    + base64(sha) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            c.out.flush();
            if (clients.size() >= 12 || clients.putIfAbsent(c.id, c) != null) { c.send("{\"type\":\"ID-TAKEN\"}"); sock.close(); return; }
            c.send("{\"type\":\"OPEN\"}");
            ByteArrayOutputStream message = new ByteArrayOutputStream();
            while (true) {
                int b0 = in.readUnsignedByte(), b1 = in.readUnsignedByte(), op = b0 & 15;
                long len = b1 & 127;
                if (len == 126) len = in.readUnsignedShort(); else if (len == 127) len = in.readLong();
                if (len < 0 || len > 1 << 20 || (b1 & 128) == 0) break;
                byte[] mask = new byte[4], data = new byte[(int) len];
                in.readFully(mask);
                in.readFully(data);
                for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
                if (op == 8) break;
                if (op == 9) { c.frame(10, data); continue; }
                if (op == 10) continue;
                message.write(data);
                if (message.size() > 1 << 20) break;
                if ((b0 & 128) == 0) continue;
                relay(c, new String(message.toByteArray(), StandardCharsets.UTF_8));
                message.reset();
            }
        } catch (Exception ignored) {
        } finally {
            try { sock.close(); } catch (IOException ignored) {}
            if (c != null && c.id != null && clients.remove(c.id, c))
                for (Client other : clients.values()) other.send("{\"type\":\"DROP\",\"src\":\"" + c.id + "\"}");
        }
    }

    private void relay(Client from, String text) {
        Matcher m = DST.matcher(text);
        if (!text.startsWith("{") || !m.find()) return;  // heartbeats
        Client to = clients.get(m.group(1));
        if (to != null) to.send("{\"src\":\"" + from.id + "\"," + text.substring(1));
        else from.send("{\"type\":\"EXPIRE\",\"src\":\"" + m.group(1) + "\"}");
    }
}
