from playwright.sync_api import sync_playwright
import subprocess
s=subprocess.Popen(['python','tools/serve.py','8195'],stdout=-3,stderr=-3)
try:
 with sync_playwright() as w:
  import zipfile
  z=zipfile.ZipFile('.astra/visual-start.zip')
  b=w.chromium.launch(args=['--enable-unsafe-swiftshader'])
  for old in [True,False]:
   p=b.new_page(viewport=dict(width=1280,height=720))
   if old:
    for path in ['src/dungeon/decor.js','src/dungeon/editor/stamps.js']:
     p.route('**/'+path,lambda r,req,path=path:r.fulfill(body=z.read(path),content_type='text/javascript'))
   p.on('pageerror',lambda e: print(str(e)[:120]))
   p.goto('http://127.0.0.1:8195/play.html?dungeon=new&quality=low')
   def click(t):p.get_by_text(t,exact=True).first.click(timeout=60000)
   def shot(n):
    p.wait_for_timeout(1700)
    print(n,p.evaluate('[G.state,G.world.current?.id,G.dungeonEditor.doc.id,G.dungeonEditor.state,G.save.data.characters.length]'))
    p.screenshot(path='docs/ai/'+n+'.jpg',quality=90)
   click('Loslegen')
   click('Thronsaal mit Podest')
   p.evaluate("""async()=>{let e=G.dungeonEditor,{paste}=await import('/src/dungeon/editor/tools.js');let a=e.floor.things[0];e.run('Saal',()=>{paste(e,e.clip,-4,-6,0);e.thing(a.id,{...a,x:1,z:4})})}""")
   p.wait_for_timeout(3000)
   p.wait_for_timeout(1700)
   click('Testen')
   click('Betreten')
   p.wait_for_function("G.state==='playing'",timeout=60000)
   p.evaluate("()=>{let v=G.camera.position; G.cam.setManual(v.clone().set(1,2.1,5),v.clone().set(1,2,-10),68)}")
   p.wait_for_timeout(6000)
   print(p.evaluate("""async()=>{let a=[],t=performance.now();for(let i=0;i<12;i++){await new Promise(requestAnimationFrame);a.push([G.renderer.info.render.calls,G.renderer.info.render.triangles])}return [performance.now()-t,a,G.renderer.info.memory,performance.memory.usedJSHeapSize]}"""))
   print(old,p.evaluate('G.dungeonEditor.doc.floors[0].things.length'))
   p.close()
 
finally:s.terminate()