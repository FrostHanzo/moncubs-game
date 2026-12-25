"""Bakes every MonCub's sprite (front and back), as drawn by the web version, into Assets/Game/Resources/moncub_sprites.txt
so the Unity version shows exactly the same art. Run after gen_designs.py + sync_web_data.py, and after any change
to Web/js/SpriteFactory.Design.js. Needs Python Playwright and Chrome; serves Web/ itself on a free port.

File format, one line per MonCub:  id|front PNG (base64)|back PNG (base64)
"""
import asyncio, http.server, os, socketserver, threading, functools
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'Assets', 'Game', 'Resources', 'moncub_sprites.txt')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=os.path.join(ROOT, 'Web'))
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

async def main():
    httpd = serve(); port = httpd.server_address[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width': 640, 'height': 360})
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
        rows = await pg.evaluate("""(async () => {
          const { Dex } = await import('./js/GameData.js'); const { SpriteFactory } = await import('./js/SpriteFactory.js');
          const out = [];
          for (const s of Dex.Species) {
            const f = SpriteFactory.Creature(s, false).canvas.toDataURL('image/png').split(',')[1];
            const k = SpriteFactory.Creature(s, true).canvas.toDataURL('image/png').split(',')[1];
            out.push(s.Id + '|' + f + '|' + k);
          }
          return out; })()""")
        await b.close()
    httpd.shutdown()
    open(OUT, 'w').write('\n'.join(rows) + '\n')
    print('baked', len(rows), 'MonCub sprites into', os.path.relpath(OUT, ROOT), '(%d KB)' % (os.path.getsize(OUT) // 1024))

asyncio.run(main())
