// ========== Utility =============
function readFileAsText(file){
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = e => res(e.target.result);
    r.onerror = e => rej(e);
    r.readAsText(file);
  });
}
function escapeHtml(t){ return t.replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

// ========== DOM Elements ============
const fileInput = document.getElementById("fileInput");
const pickBtn = document.getElementById("pickBtn");
const dropZone = document.getElementById("dropZone");
const mapList = document.getElementById("mapList");
const mapName = document.getElementById("mapName");
const mapW = document.getElementById("mapW");
const mapH = document.getElementById("mapH");
const metaBox = document.getElementById("metaBox");

const mapCanvas = document.getElementById("mapCanvas");
const ctx = mapCanvas.getContext("2d");

const zoomIn = document.getElementById("zoomIn");
const zoomOut = document.getElementById("zoomOut");
const exportBtn = document.getElementById("exportBtn");
const clearBtn = document.getElementById("clearBtn");

let maps = [];
let active = null;
let tileSize = 32;

// ========== File Upload ===============
pickBtn.onclick = () => fileInput.click();

dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("drag"); });
dropZone.addEventListener("dragleave", ()=> dropZone.classList.remove("drag"));
dropZone.addEventListener("drop", async e => {
  e.preventDefault();
  dropZone.classList.remove("drag");
  const f = e.dataTransfer.files[0];
  if(f) await handleFile(f);
});

fileInput.onchange = async e => {
  const f = e.target.files[0];
  if(f) await handleFile(f);
  fileInput.value = "";
};

async function handleFile(file){
  try{
    const text = await readFileAsText(file);
    const data = JSON.parse(text);
    addMap(data, file.name);
  }catch(e){
    alert("Invalid map file!");
  }
}

function addMap(data, name){
  if(!data.width || !data.height || !Array.isArray(data.tiles)){
    alert("Invalid map format!");
    return;
  }
  const id = Date.now();
  maps.push({
    id,
    name: data.name || name,
    width: data.width,
    height: data.height,
    tiles: data.tiles,
    metadata: data.metadata || {}
  });
  active = id;
  save();
  renderList();
  loadMap();
}

// ========== List ===============
function renderList(){
  mapList.innerHTML = "";
  maps.forEach(m=>{
    const li = document.createElement("div");
    li.className = "map-item";
    li.innerHTML = `
      <div>
        <div style="font-weight:600">${escapeHtml(m.name)}</div>
        <div class="meta">${m.width}×${m.height} • ${m.tiles.length} tiles</div>
      </div>
      <div class="row">
        <button data-load="${m.id}">Load</button>
        <button data-del="${m.id}">Delete</button>
      </div>
    `;
    mapList.appendChild(li);

    li.querySelector("[data-load]").onclick = e => { active = m.id; loadMap(); };
    li.querySelector("[data-del]").onclick = e => {
      maps = maps.filter(x=>x.id!==m.id);
      if(active === m.id) active = maps[0]?.id || null;
      save(); renderList(); loadMap();
    };
  });
}

// ========== Load map ===============
function loadMap(){
  const m = maps.find(x=>x.id===active);
  if(!m) return;

  mapName.value = m.name;
  mapW.value = m.width;
  mapH.value = m.height;
  metaBox.value = JSON.stringify(m.metadata,null,2);
  draw(m);
}

// ========== Draw Canvas ===============
function tileColor(t){
  return t===1 ? "#12303b" :
         t===2 ? "#0b3b2e" : "#071827";
}

function draw(m){
  let cols=m.width, rows=m.height;
  mapCanvas.width = cols * tileSize;
  mapCanvas.height = rows * tileSize;

  ctx.clearRect(0,0,mapCanvas.width,mapCanvas.height);

  for(let y=0;y<rows;y++){
    for(let x=0;x<cols;x++){
      let idx=y*cols+x, t=m.tiles[idx]||0;
      ctx.fillStyle = tileColor(t);
      ctx.fillRect(x*tileSize, y*tileSize, tileSize, tileSize);
      ctx.strokeStyle="rgba(255,255,255,0.03)";
      ctx.strokeRect(x*tileSize, y*tileSize, tileSize, tileSize);
    }
  }
}

// click to cycle tile
mapCanvas.addEventListener("click", e=>{
  const rect = mapCanvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left)/tileSize);
  const y = Math.floor((e.clientY - rect.top)/tileSize);
  const m = maps.find(x=>x.id===active);
  if(!m) return;

  const idx = y*m.width + x;
  m.tiles[idx] = ((m.tiles[idx]||0)+1)%3;
  draw(m);
  save();
});

// zoom
zoomIn.onclick = ()=>{ tileSize=Math.min(tileSize+4,64); draw(maps.find(x=>x.id===active)); };
zoomOut.onclick = ()=>{ tileSize=Math.max(tileSize-4,12); draw(maps.find(x=>x.id===active)); };

// export map
exportBtn.onclick = ()=>{
  const m = maps.find(x=>x.id===active);
  if(!m) return;

  m.name = mapName.value || m.name;
  m.width = parseInt(mapW.value)||m.width;
  m.height = parseInt(mapH.value)||m.height;

  try{ m.metadata = JSON.parse(metaBox.value||"{}"); }
  catch(e){ alert("Metadata JSON invalid"); return; }

  const blob = new Blob([JSON.stringify(m,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=(m.name||"map")+".map";
  a.click();
  URL.revokeObjectURL(url);

  save();
};

// clear
clearBtn.onclick = ()=>{
  if(confirm("Saaf karna hai?")){
    maps=[]; active=null;
    save(); renderList();
    ctx.clearRect(0,0,mapCanvas.width,mapCanvas.height);
  }
};

// localStorage
function save(){ localStorage.setItem("cf_maps_v1", JSON.stringify(maps)); }
function load(){ maps = JSON.parse(localStorage.getItem("cf_maps_v1")||"[]"); }

load(); renderList(); loadMap();