package com.rooksacrifice.online;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Lan")
public class LanPlugin extends Plugin {
    private final LanServer server = new LanServer();

    @PluginMethod
    public void start(PluginCall call) {
        new Thread(() -> {
            try {
                server.start();
                JSArray list = new JSArray();
                for (String a : LanServer.addresses()) list.put(a);
                JSObject result = new JSObject();
                result.put("ips", list);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.toString());
            }
        }).start();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        server.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() { server.stop(); }
}
