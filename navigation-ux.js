(function(){
  function text(value){return String(value??'').replace(/[&<>"']/g,function(char){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]})}
  function renderOkrDirect(){
    fetch('/api/data').then(function(response){return response.json()}).then(function(data){
      var objectives=Array.isArray(data.objectives)?data.objectives:[];
      var keyResults=Array.isArray(data.keyResults)?data.keyResults:[];
      var observations=Array.isArray(data.observations)?data.observations:[];
      var people=Array.isArray(data.people)?data.people:(Array.isArray(data.users)?data.users:[]);
      var owner=function(id){if(typeof id==='string'&&id&&!id.startsWith('user-'))return id;var person=people.find(function(item){return item.id===id});return person?person.name:'Unassigned'};
      var latest=function(kr){var nested=Array.isArray(kr.observations)?kr.observations:[];return nested.concat(observations.filter(function(item){return item.keyResultId===kr.id})).sort(function(a,b){return String(b.createdAt||'').localeCompare(String(a.createdAt||''))})[0]};
      var progress=function(kr){var value=latest(kr)?.value??kr.currentValue??kr.startValue??0;var start=Number(kr.startValue??kr.baselineValue??0);var target=Number(kr.targetValue||0);var pct=target===start?0:Math.round(((Number(value)-start)/(target-start))*100);return Math.max(0,Math.min(100,pct))};
      var html='<div class="head"><div><h1>Objectives &amp; Key Results</h1><p>Track outcomes, progress, and ownership in one place.</p></div><button class="btn primary" onclick="addObjective()">New objective</button></div>';
      if(!objectives.length){html+='<div class="empty"><h3>No objectives yet</h3><p>Create an objective to start tracking key results.</p><button class="btn primary" onclick="addObjective()">Create objective</button></div>'}
      objectives.forEach(function(objective){
        var results=(Array.isArray(objective.keyResults)?objective.keyResults:keyResults.filter(function(kr){return kr.objectiveId===objective.id}));
        html+='<section class="card" style="margin-bottom:16px"><div class="row between"><div><h3>'+text(objective.title)+'</h3><p>'+text(objective.description||'')+'</p></div><button class="btn" onclick="addKeyResult('+JSON.stringify(objective.id)+')">Add key result</button></div><div class="muted" style="margin:10px 0">'+results.length+' key results · '+text(owner(objective.ownerId))+'</div>';
        if(!results.length){html+='<div class="empty compact"><p>No key results yet.</p></div>'}
        results.forEach(function(kr){var item=latest(kr);var pct=progress(kr);html+='<div class="list-row"><div style="flex:1"><strong>'+text(kr.title||kr.name)+'</strong><div class="muted">'+text(owner(kr.ownerId||objective.ownerId||objective.owner))+' · '+pct+'% progress · '+(item?'Updated '+text(new Date(item.createdAt).toLocaleDateString()):'No update yet')+'</div><div class="progress"><span style="width:'+pct+'%"></span></div></div><div class="row"><button class="btn small" onclick="addObservation(findKr('+JSON.stringify(kr.id)+'))">Update</button><button class="btn small" onclick="showHistory(findKr('+JSON.stringify(kr.id)+'))">History</button></div></div>'});
        html+='</section>';
      });
      document.querySelector('#app').innerHTML=html;
    }).catch(function(){var app=document.querySelector('#app');if(app)app.innerHTML='<div class="empty"><h3>Could not load objectives</h3><p>Refresh and try again.</p></div>'})
  }
  document.addEventListener('click',function(event){var nav=event.target.closest?.('.nav');if(!nav)return;setTimeout(function(){if(nav.dataset.page==='OKRs'){renderOkrDirect()}else if(window.render){window.render()}},0)},false)
})();
