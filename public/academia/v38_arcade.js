/* IMPULZ CRECE V38 — Arcade de aprendizaje */
(function(){
  const originalRenderCourses=renderCourses;
  const originalRenderChallenges=renderChallenges;
  function decorateArcade(){
    vista.querySelectorAll('.course-card,.v19-class-card,.v19-challenge-card').forEach(card=>{
      card.classList.add('v38-arcade-card');
      if(!card.querySelector('.v38-card-scan')){const scan=document.createElement('span');scan.className='v38-card-scan';scan.setAttribute('aria-hidden','true');card.append(scan);}
    });
    vista.querySelectorAll('.v19-page-hero').forEach(hero=>hero.classList.add('v38-arcade-hero'));
  }
  renderCourses=function(){if(typeof v19LegacyRenderCourses==='function'){v19LegacyRenderCourses();decorateArcade();}else originalRenderCourses();};
  renderChallenges=function(){if(typeof v19LegacyRenderChallenges==='function'){v19LegacyRenderChallenges();decorateArcade();}else originalRenderChallenges();};
  function decorateGame(mode){
    const shell=vista.querySelector('.v19-game-shell');if(!shell)return;
    shell.classList.add('v20-arcade','v38-game-world');
    const banner=shell.querySelector('.v19-game-banner');
    if(banner&&!shell.querySelector('.v20-arcade-label'))banner.insertAdjacentHTML('beforebegin',`<div class="v20-arcade-label"><span>${mode==='class'?'✦ IMPULZ ARCADE':'◇ IMPULZ CHALLENGE'}</span><span>${mode==='class'?'MISIÓN INTERACTIVA · APRENDE JUGANDO':'DESAFÍO EMPRESARIAL · DECIDE Y DESCUBRE'}</span></div>`);
    const stage=shell.querySelector('.v19-game-stage');if(stage){stage.classList.add('v38-game-stage');const heading=stage.querySelector('.v19-stage-heading');if(heading&&!stage.querySelector('.v38-game-hud')){const hud=document.createElement('div');hud.className='v38-game-hud';hud.innerHTML=`<span><i class="v38-live-dot"></i> PARTIDA EN CURSO</span><b>${mode==='class'?'MISIÓN':'DESAFÍO'} <em>◆</em></b><span>PROGRESO GUARDADO</span>`;heading.insertAdjacentElement('afterend',hud);}const feedback=stage.querySelector('.v19-game-feedback');if(feedback)feedback.classList.add('v38-game-feedback');}
    if(typeof v20AttachMissionFeedback==='function')v20AttachMissionFeedback(mode);
  }
  openCourse=function(id){const index=(Array.isArray(CURSOS)?CURSOS:[]).findIndex(c=>c.id===id);const gameClass=V19_CLASSES[Math.max(0,index)];if(gameClass&&typeof v19LegacyOpenCourse==='function'){v19LegacyOpenCourse(gameClass.id);decorateGame('class');}};
  openChallenge=function(id){const direct=V19_CHALLENGES.find(c=>c.id===id);const index=(Array.isArray(RETOS)?RETOS:[]).findIndex(c=>c.id===id);const gameChallenge=direct||V19_CHALLENGES[Math.max(0,index)];if(gameChallenge&&typeof v19LegacyOpenChallenge==='function'){v19LegacyOpenChallenge(gameChallenge.id);decorateGame('challenge');}};
  document.addEventListener('click',e=>{const target=e.target.closest('.v19-game-stage button,.v19-game-stage [role="button"]');if(!target)return;target.classList.remove('v38-tap');void target.offsetWidth;target.classList.add('v38-tap');},true);
})();
