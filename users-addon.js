(function(){
  let addonDb={users:[]};
  const originalRender=window.render;
  window.openUser=function(user){
    const edit=!!user, u=user||{name:'',department:'Software Department',email:'',position:'',role:'Developer',active:true};
    document.querySelector('#modalContent').innerHTML='<h2>'+(edit?'Edit user':'Add user')+'</h2><form id="userForm"><div class="field"><label>NAME</label><input name="name" required value="'+esc(u.name)+'"></div><div class="field"><label>DEPARTMENT</label><input name="department" required value="'+esc(u.department)+'"></div><div class="field"><label>EMAIL</label><input name="email" type="email" required value="'+esc(u.email)+'"></div><div class="field"><label>POSITION</label><input name="position" required value="'+esc(u.position)+'"></div><div class="field"><label>ROLE</label><select name="role">'+['Executive Sponsor','Product Manager','Team Leader','Developer','Business Stakeholder'].map(r=>'<option '+(r===u.role?'selected':'')+'>'+r+'</option>').join('')+'</select></div><div class="field"><label>STATUS</label><select name="active"><option value="true" '+(u.active!==false?'selected':'')+'>Active</option><option value="false" '+(u.active===false?'selected':'')+'>Inactive</option></select></div><div class="actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Save user</button></div></form>';
    document.querySelector('#modal').style.display='flex';
    document.querySelector('#userForm').onsubmit=async function(e){e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.active=x.active==='true';await fetch('/api/users'+(edit?'/'+user.id:''),{method:edit?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});closeModal();load()};
  };
  window.render=function(){
    if(document.querySelector('.nav.active')?.dataset.page!=='Users') return originalRender();
    document.querySelector('#crumb').textContent='Users';
    window.findUser=function(id){return addonDb.users.find(x=>x.id===id)};
    const cards=addonDb.users.map(u=>'<div class="row"><div class="icon">♙</div><div class="grow"><b>'+esc(u.name)+'</b><small>'+esc(u.position||u.role)+' · '+esc(u.department||'Software Department')+' · '+esc(u.email)+'</small></div><span class="tag '+(u.active===false?'draft':'')+'">'+(u.active===false?'Inactive':'Active')+'</span><button class="btn secondary" onclick="openUser(findUser(\''+u.id+'\'))">Edit</button><button class="delete" onclick="del(\'users\',\''+u.id+'\')">×</button></div>').join('');
    document.querySelector('#app').innerHTML=layout('People & access','Manage department members, positions, roles, and access status.','<button class="btn" onclick="openUser()">＋ Add user</button>')+'<div class="panel"><div class="section" style="margin:0 0 8px"><div><h2>'+addonDb.users.length+' people</h2><p>Changes are saved immediately to your local database.</p></div></div>'+cards+'</div>';
  };
  const oldLoad=window.load; window.load=async function(){addonDb=await fetch('/api/data').then(r=>r.json());return oldLoad()};
  fetch('/api/data').then(r=>r.json()).then(x=>addonDb=x);
})();
