'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const projects = window.ANT_PROJECTS;
  const preview = window.ANT_MODELS;
  const featured = [
    ['station', '03 号雪站', '从雪峰上的观测站开始，拆开球壳，看看三角面板下的钢架和检修廊。'],
    ['well', '环形井壁', '沿着内壁往下看，逐层分离维护廊道、环带和北侧站厅。'],
    ['excavator', '冰原工地', '切到塔架侧面，沿着转运廊查看支承结构和履带平台。'],
    ['aurora', '极冠与光丝', '绕到地球背面，将极冠、经纬光列和长短晶丝分别显示。']
  ];
  const repo = 'https://github.com/MiRaToo/wandering-earth-3-blender-assets';
  const files = repo + '/releases/download/v1.0.0/';
  const byProject = new Map(projects.map(p => [p.id,p]));
  const fav = ['station','convoy','pilot','aurora','well','blink','excavator','silicon','trestle','airlift','knit','cloud'];
  const models = [...fav.map(k => preview.find(m => k===m.id)),...preview.filter(m=>!fav.includes(m.id))];
  const groups = { models:['全部','场景','人物','车辆','微观','天体','片尾','含动作'],
    projects:['全部','雪地与人物','微观与宇宙','升空长镜头','片尾','制作演示'] };
  const $grid = $('grid'), search = $('q'), $dialog = $('panel');
  const fmt = n => n.toLocaleString('en-US');
  const size = n => n < 1048576 ? Math.round(n/1024)+' KiB' : (n/1048576).toFixed(1)+' MiB';
  const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
  const pad = n => String(n).padStart(2, '0');
  // Only the checked-in manifest supplies markup. Location and search values
  // are matched as text and never interpolated into HTML or download paths.
  let idx = 0;
  function showFeature(n) {
    idx=(n+featured.length)%featured.length;
    const [id,title,body]=featured[idx], model=models.find(m=>m.id===id);
    const project=byProject.get(model.project);
    $('hero').src=project.preview;
    $('hero').alt=title+' · Blender 试渲';
    $('code').textContent=project.id;
    $('title').textContent=title;
    $('pitch').textContent=body;
    $('rotate').href=model.viewer;
    $('scene').href=window.ANT_RELEASES[project.id];
    $('scene').title='下载 '+project.id+'.blend · '+size(project.bytes);
    $('slideCount').textContent=pad(idx+1)+' / '+pad(featured.length);
  }
  $('prevShot').onclick=()=>showFeature(idx-1);
  $('nextShot').onclick=()=>showFeature(idx+1);
  showFeature(0);

  const readState=()=>{
    const params=new URLSearchParams(location.hash.slice(1));
    const view=params.get('view')==='projects'?'projects':'models';
    const category=params.get('category');
    return {view,category:groups[view].includes(category)?category:'全部',term:(params.get('q')||'').slice(0,80)};
  };
  let state=readState();
  function remember(){
    const p=new URLSearchParams();
    if (state.view!=='models') p.set('view',state.view);
    if (state.category!=='全部') p.set('category',state.category);
    if (state.term) p.set('q',state.term);
    const address=location.href.split('#')[0]+(p.size?'#'+p:'');
    try{history.replaceState(null,'',address)}catch{ /* offline URL may be immutable */ }
  }
  function download(href,txt,hint){
    return '<a class="download" href="'+href+'" title="'+hint+'" aria-label="'+hint+'">'+icon('down')+txt+'</a>';
  }
  function modelCard(m){
    const bytes=size(window.ANT_GLB_BYTES[m.id]);
    const tag=m.motion?'<span class="badge mint">'+icon('play')+(m.motion.last-m.motion.first+1)+' 帧</span>':'';
    return '<article><a class="card" href="'+m.viewer+'" data-id="'+m.id+'" aria-label="查看 '+m.name+'">'+
      '<div class="photo"><img loading="lazy" width="720" height="400" src="'+m.thumbnail+'" alt="">'+tag+
      '<span class="hover">'+icon('cube')+'查看模型</span></div>'+
      '<h3>'+m.name+'</h3><div class="sub">'+m.category+'<i></i>'+m.parts+' 个部件组<i></i>'+fmt(m.triangles)+' 面</div></a>'+
      download(window.ANT_GLB[m.id],'GLB',m.name+' · 下载静态 GLB · '+bytes)+'</article>';
  }
  function projectCard(p){
    const label=p.title.replace(/^升空 \d+ · /,'');
    return '<article><button class="card" data-project="'+p.id+'" aria-label="查看 '+p.id+' '+label+'">'+
      '<div class="photo"><img loading="lazy" width="864" height="456" src="'+p.preview+'" alt=""><span class="badge">'+p.id+'</span>'+
      '<span class="hover">工程详情 '+icon('out')+'</span></div><h3>'+label+'</h3><div class="sub">第 '+p.first+'–'+p.last+' 帧<i></i>'+size(p.bytes)+'</div></button>'+
      download(window.ANT_RELEASES[p.id],'.blend',p.title+' · 下载工程 · '+size(p.bytes))+'</article>';
  }
  function renderGrid(){
    const isProjects=state.view==='projects';
    const all=isProjects?projects:models;
    const terms=state.term.trim().toLowerCase().split(/\s+/);
    const shown=all.filter(d=>{
      if (state.category!=='全部' && state.category!==d.category && !(state.category==='含动作'&&d.motion))return false;
      const fields=[d.id,d.title,d.name,d.note,d.project,d.category,d.motion?'动作':''];
      if(isProjects) fields.push(...models.filter(m=>m.project===d.id).map(m=>m.name));
      else fields.push(byProject.get(d.project).title);
      const key=fields.join(' ').toLowerCase();
      return terms.every(t=>key.includes(t));
    });
    $grid.innerHTML=shown.map(isProjects?projectCard:modelCard).join('');
    $('hits').textContent=shown.length+(isProjects?' 份工程':' 个模型');
    document.querySelector('.empty').hidden=!!shown.length;
    remember();
  }
  function filters(){
    $('models').setAttribute('aria-pressed',state.view==='models');
    $('projects').setAttribute('aria-pressed',state.view==='projects');
    const items=groups[state.view];
    $('filters').innerHTML=items.map(s=>'<button aria-pressed="'+(s===state.category)+'">'+s+'</button>').join('');
    search.value=state.term;
    renderGrid();
  }
  $('filters').onclick=e=>{
    const item=e.target.closest('button');
    if(!item)return;
    state.category=item.textContent;
    for (const b of $('filters').children)b.setAttribute('aria-pressed',b===item);
    renderGrid();
  };
  for(const view of ['projects','models'])$(view).onclick=()=>{
    if(view===state.view)return;
    state.view=view;state.category='全部';filters();
  };
  search.maxLength=80;
  search.oninput=()=>{state.term=search.value;renderGrid()};
  $('clear').onclick=()=>{state.term='';state.category='全部';filters();search.focus()};
  window.addEventListener('hashchange',()=>{state=readState();filters()});
  filters();

  function popup(html){
    $('details').innerHTML=html;
    $dialog.showModal();
    $dialog.scrollTop=0;
  }
  const dialogLink=(href,name,hint,download=true)=>'<a class="row" href="'+href+'"><div><b>'+name+'</b><br><span>'+hint+'</span></div>'+icon(download?'down':'out')+'</a>';
  function showProject(id){
    const p=byProject.get(id);
    if(!p)return;
    const links=models.filter(m=>m.project===p.id);
    const facts=[['物体',fmt(p.objects)],['材质',fmt(p.materials)],['相机',fmt(p.cameras)],['预览帧',p.frame]];
    popup('<img class="still" src="'+p.preview+'" alt="'+p.title+'"><div class="body"><div class="overline">'+p.id+' / '+p.category+'</div>'+
      '<h2 id="dialogTitle">'+p.title+'</h2><p>Blender 4.5 LTS　·　24 fps　·　第 '+p.first+'–'+p.last+' 帧</p>'+
      '<dl>'+facts.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
      '<a class="primary" href="'+window.ANT_RELEASES[id]+'">'+icon('down')+'下载 '+id+'.blend　'+size(p.bytes)+'</a>'+
      (links.length?'<h4>相关三维模型</h4><div class="related">'+links.map(m=>'<a href="'+m.viewer+'"><img src="'+m.thumbnail+'" alt="">'+m.name+'</a>').join('')+'</div>':'')+'</div>');
  }
  $grid.addEventListener('click',e=>{
    const button=e.target.closest('[data-project]');
    if (button)showProject(button.dataset.project);
  });
  $('get').onclick=()=>popup('<div class="body info"><h2 id="dialogTitle">下载资源</h2><p>想编辑相机与动画，可以在「Blender 工程」中选择单个场景。</p>'+
    dialogLink(files+'Ants-GLB-v1.0.0.zip','24 个 GLB 模型','77.6 MiB · 静态分件与顶点色')+
    dialogLink(repo+'/archive/refs/heads/main.zip','离线模型库与源码','完整解压后双击 index.html')+
    dialogLink(repo+'/releases/tag/v1.0.0','全部发布文件','分开下载 Blender 工程、GLB 和校验清单',false)+
    dialogLink(repo+'/blob/main/README.md#batch','批量下载说明','按工程编号下载并校验 SHA-256',false)+'</div>');
  $('how').onclick=()=>popup('<div class="body info"><h2 id="dialogTitle">使用说明</h2>'+
    '<h4>查看模型</h4><p>拖动旋转，滚轮缩放，右键平移。双击选中部件，按 R 回到初始机位。选「含动作」可查看 31 帧的提领动作与 40 帧的眨眼动作。</p>'+
    '<h4>选择格式</h4><p>GLB 使用查看器的归一化比例和部件分色，动作取静态参考帧。Blender 工程保留了相机、动画、材质与灯光，贴图已内嵌。查看器帧号加 1 对应 Blender 帧号。</p>'+
    '<h4>关于项目</h4><p>Mirato 与 Astra6.3 参照《流浪地球3》预告片《蚂蚁》03:21 之后的画面制作。遮挡面、人物表情和部分材质由单机位估计，均为非官方重建。未附原片、原声或配乐。</p>'+
    dialogLink(repo+'/blob/main/NOTICE.md','来源与使用说明','参考片、道具图样与第三方素材',false)+'</div>');
  $dialog.onclick=e=>{if(e.target===$dialog)$dialog.close()};
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!$dialog.open&&document.activeElement!==search&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault();search.focus();search.select();
    }
  });
})();
