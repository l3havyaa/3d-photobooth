/* Shared runtime for every print template.
   A template defines `const PHOTOS = [...]` in its own <script> first, then loads this file. Provides:
   • photo slots   <div class="slot" data-slot="0" data-label="…">  (click to preview a local image)
   • fitted text   <span data-fit>        – scales to fill its column exactly (fitAll())
   • barcodes      <svg data-barcode="123" data-vertical>
   • QR code       <div class="qr" data-qr>  – links to the GitHub repo */
const QR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><path fill="#1d1d1b" d="M0 0h7v1h-7zM13 0h2v1h-2zM17 0h2v1h-2zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h3v1h-3zM12 1h2v1h-2zM16 1h1v1h-1zM18 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM16 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM10 3h1v1h-1zM12 3h2v1h-2zM15 3h3v1h-3zM19 3h2v1h-2zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM12 4h2v1h-2zM16 4h1v1h-1zM19 4h2v1h-2zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM17 5h1v1h-1zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h1v1h-1zM11 7h1v1h-1zM14 7h1v1h-1zM16 7h1v1h-1zM18 7h2v1h-2zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h10v1h-10zM20 8h3v1h-3zM25 8h3v1h-3zM2 9h1v1h-1zM4 9h1v1h-1zM7 9h5v1h-5zM13 9h3v1h-3zM17 9h1v1h-1zM19 9h3v1h-3zM23 9h2v1h-2zM26 9h2v1h-2zM0 10h7v1h-7zM10 10h1v1h-1zM13 10h4v1h-4zM18 10h1v1h-1zM24 10h1v1h-1zM0 11h1v1h-1zM5 11h1v1h-1zM9 11h1v1h-1zM11 11h1v1h-1zM14 11h3v1h-3zM20 11h2v1h-2zM25 11h1v1h-1zM0 12h1v1h-1zM3 12h4v1h-4zM9 12h2v1h-2zM12 12h1v1h-1zM16 12h1v1h-1zM20 12h1v1h-1zM22 12h2v1h-2zM28 12h1v1h-1zM2 13h1v1h-1zM4 13h1v1h-1zM7 13h6v1h-6zM14 13h3v1h-3zM18 13h3v1h-3zM22 13h3v1h-3zM27 13h2v1h-2zM1 14h4v1h-4zM6 14h1v1h-1zM9 14h2v1h-2zM14 14h2v1h-2zM18 14h1v1h-1zM20 14h2v1h-2zM24 14h3v1h-3zM4 15h1v1h-1zM7 15h1v1h-1zM11 15h2v1h-2zM14 15h1v1h-1zM16 15h1v1h-1zM19 15h1v1h-1zM23 15h2v1h-2zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h2v1h-2zM5 16h3v1h-3zM9 16h1v1h-1zM13 16h2v1h-2zM17 16h1v1h-1zM19 16h1v1h-1zM21 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h4v1h-4zM5 17h1v1h-1zM8 17h1v1h-1zM10 17h1v1h-1zM13 17h1v1h-1zM15 17h2v1h-2zM18 17h2v1h-2zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h3v1h-3zM4 18h3v1h-3zM11 18h1v1h-1zM13 18h7v1h-7zM24 18h2v1h-2zM28 18h1v1h-1zM0 19h1v1h-1zM3 19h1v1h-1zM20 19h1v1h-1zM22 19h1v1h-1zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h3v1h-3zM15 20h10v1h-10zM26 20h3v1h-3zM8 21h2v1h-2zM11 21h5v1h-5zM17 21h2v1h-2zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM9 22h1v1h-1zM12 22h6v1h-6zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM12 23h2v1h-2zM16 23h1v1h-1zM19 23h2v1h-2zM24 23h1v1h-1zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM9 24h3v1h-3zM13 24h1v1h-1zM16 24h1v1h-1zM18 24h8v1h-8zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM10 25h1v1h-1zM12 25h1v1h-1zM15 25h1v1h-1zM19 25h3v1h-3zM25 25h2v1h-2zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM9 26h1v1h-1zM12 26h1v1h-1zM14 26h2v1h-2zM17 26h11v1h-11zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h3v1h-3zM14 27h1v1h-1zM22 27h2v1h-2zM25 27h2v1h-2zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h3v1h-3zM14 28h2v1h-2zM17 28h1v1h-1zM19 28h1v1h-1zM22 28h3v1h-3zM26 28h1v1h-1z"/></svg>'; // QR → github.com/l3havyaa/3d-photobooth

/* ---------- photo slots: fill PHOTOS, or click a slot to preview a local image ---------- */
const CAMERA="<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z\"/><circle cx=\"12\" cy=\"13\" r=\"3.6\"/></svg>";
const picker=Object.assign(document.createElement("input"),{type:"file",accept:"image/*",hidden:true});
document.body.appendChild(picker); let activeSlot=null;
function setPhoto(s,src){s.querySelector("img").src=src;s.classList.add("has");}
document.querySelectorAll(".slot").forEach(s=>{
  const i=+s.dataset.slot, label=s.dataset.label||("Photo "+(i+1));
  s.innerHTML=`<img alt="${label}"><div class="ph">${CAMERA}<span>${label}</span></div>`+s.innerHTML;
  if(PHOTOS[i]) setPhoto(s,PHOTOS[i]);
  s.addEventListener("click",()=>{activeSlot=s;picker.click();});
});
picker.onchange=e=>{const f=e.target.files[0]; if(f&&activeSlot) setPhoto(activeSlot,URL.createObjectURL(f)); picker.value="";};

/* ---------- text that should span its column exactly: <span data-fit> ---------- */
function fitAll(){
  document.querySelectorAll("[data-fit]").forEach(el=>{
    const p=el.parentElement, cs=getComputedStyle(p);
    const W=(p.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))*(+el.dataset.fit||1);
    el.style.fontSize="100px"; el.style.fontSize=(100*W/el.scrollWidth)+"px";
  });
}
document.fonts.ready.then(fitAll); addEventListener("resize",fitAll);

/* ---------- decorative barcodes: <svg data-barcode="digits" data-vertical> ---------- */
document.querySelectorAll("svg[data-barcode]").forEach((svg,k)=>{
  const NS="http://www.w3.org/2000/svg", v=svg.hasAttribute("data-vertical");
  let s=11+k; const rnd=()=>(s=(s*9301+49297)%233280)/233280;
  const L=v?150:200, T=v?40:44; svg.setAttribute("viewBox",v?"0 0 60 180":"0 0 210 60");
  let p=4;
  while(p<L){const w=[1,1,2,3][Math.floor(rnd()*4)];const r=document.createElementNS(NS,"rect");
    if(v){r.setAttribute("x",2);r.setAttribute("y",p);r.setAttribute("width",T);r.setAttribute("height",w);}
    else{r.setAttribute("x",p);r.setAttribute("y",2);r.setAttribute("width",w);r.setAttribute("height",T);}
    r.setAttribute("fill","currentColor");svg.appendChild(r);p+=w+[1,1,2][Math.floor(rnd()*3)];}
  const t=document.createElementNS(NS,"text"); t.textContent=svg.dataset.barcode;
  t.setAttribute("font-family","Arial,sans-serif"); t.setAttribute("font-size","11"); t.setAttribute("fill","currentColor"); t.setAttribute("letter-spacing","1.5");
  if(v) t.setAttribute("transform","translate(56 4) rotate(90)"); else {t.setAttribute("x",4); t.setAttribute("y",58);}
  svg.appendChild(t);
});

/* ---------- QR (links to the GitHub repo) ---------- */
document.querySelectorAll("[data-qr]").forEach(el=>el.innerHTML=QR_SVG);
