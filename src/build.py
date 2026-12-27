import pathlib
here = pathlib.Path(__file__).resolve().parent
read = lambda f: (here / f).read_text(encoding='utf-8')
html = read('index.template.html')
game = ''.join(read(f) for f in ('audio_data.js', 'audio_extra.js', 'engine.js', 'game.js', 'models.js', 'audio.js', 'story.js', 'controls.js', 'modes.js', 'horror.js', 'online.js', 'voice.js', 'lan.js', 'party.js', 'fun.js', 'arena.js', 'arena2.js', 'arena3.js', 'lanvoice.js', 'phone.js', 'turn.js', 'uisize.js', 'boot.js'))
game = game.replace("'use strict';", '')
for tag, code in (('/*THREE*/', read('three.min.js') + '\n</script>\n<script>' + read('peerjs.min.js')), ('/*GAME*/', "'use strict';\n" + game)):
    html = html.replace(tag, code, 1)
(here.parent / 'index.html').write_text(html, encoding='utf-8')
