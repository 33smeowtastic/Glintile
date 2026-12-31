// Brothforge — visitor controls. The host owns preferences and each action.
;(() => {
  'use strict';
  if (window.BrothforgeVisitor) return;
  const mounts = new WeakMap();
  let serial = 0;
  const shapes = {
    "about": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5m0-9v.5\"/>",
    "more": "<g stroke=\"none\" fill=\"currentColor\"><circle cx=\"4\" cy=\"12\" r=\"1.7\"/><circle cx=\"12\" cy=\"12\" r=\"1.7\"/><circle cx=\"20\" cy=\"12\" r=\"1.7\"/></g>",
    "install": "<path d=\"M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4\"/>",
    "tilt": "<rect x=\"6\" y=\"3\" width=\"12\" height=\"18\" rx=\"2.5\" transform=\"rotate(22 12 12)\"/><path d=\"m9.3 17 1.8.7M3 4H1m1-1v2m17 15h3\"/>",
    "conceal": "<path d=\"M4 4l16 16M2.8 12s3.2-6 9.2-6 9.2 6 9.2 6a14 14 0 0 1-3 3.6M14 18c-7 1-11.2-6-11.2-6M10 10a3 3 0 0 0 4 4\"/>",
    "settings": "<path d=\"M3 5h10M18 5h3M3 12h3m5 0h10M3 19h9m5 0h4\"/><circle cx=\"15.5\" cy=\"5\" r=\"2.3\"/><circle cx=\"8.5\" cy=\"12\" r=\"2.3\"/><circle cx=\"14.5\" cy=\"19\" r=\"2.3\"/>",
    "sound": "<path d=\"M3 9h4l5-4v14l-5-4H3zM15.5 8c2.4 2.4 2.4 5.6 0 8M18.5 5c4 4.2 4 9.8 0 14\"/>",
    "mute": "<path d=\"M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5\"/>",
    "moon": "<path d=\"M20.5 13.7A8.9 8.9 0 0 1 10.1 3.4a8.98 8.98 0 1 0 10.4 10.3Z\"/><path d=\"M16.9 3v5m-2.5-2.5h5\"/>",
    "sun": "<circle cx=\"12\" cy=\"12\" r=\"4.2\"/><path d=\"M12 2v2.2m0 15.6V22M2 12h2.2m15.6 0H22M4.9 5l1.55 1.5m11.1 11L19.1 19M5 19l1.5-1.5m11-11L19 5\"/>",
    "language": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z\"/>",
    "type": "<path d=\"M3 19 8.5 5 14 19M5.1 14H12m4-3c4.5-1.6 5.2.6 5.2 3v5m0-5.4c-7.8-1-7.5 8.4 0 4\"/>",
    "colors": "<path d=\"M12 2.8c4.7 0 9.4 3.4 9.4 8.6 0 4-2.1 5.8-5.3 5.4-1.9-.3-3.2-.1-3.1 2.1.2 1.8-.7 2.4-2.3 2.2C5.9 20.6 2.6 16.7 2.6 12c0-5 4.2-9.2 9.4-9.2Z\"/><g fill=\"currentColor\" stroke=\"none\"><circle cx=\"7\" cy=\"11.4\" r=\"1.3\"/><circle cx=\"10.3\" cy=\"7.6\" r=\"1.3\"/><circle cx=\"15.3\" cy=\"8.1\" r=\"1.3\"/><circle cx=\"17.9\" cy=\"12.2\" r=\"1.3\"/></g>",
    "music": "<path d=\"M9 17.3V6l11-2v11.2M9 9.6l11-2\"/><ellipse cx=\"6\" cy=\"17.8\" rx=\"3\" ry=\"2.3\" transform=\"rotate(-16 6 17.8)\"/><ellipse cx=\"17\" cy=\"15.9\" rx=\"3\" ry=\"2.3\" transform=\"rotate(-16 17 15.9)\"/>",
    "motion": "<path d=\"M12 3a9 9 0 1 1-8.9 10.5M10 3.2 8.3 4M5.6 6 4.5 7.5M3.4 10v.4\"/><path d=\"m10 8 6 4-6 4Z\"/>",
    "chime": "<path d=\"M3 9v6m4.5-9.5v13M12 3v18m4.5-14v10M21 9v6\"/>",
    "question": "<path d=\"M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z\"/><path d=\"M9 7h6m-6 4h4\"/>",
    "close": "<path d=\"m6 6 12 12M18 6 6 18\"/>",
    "right": "<path d=\"m10 6 6 6-6 6\"/>",
    "reset": "<path d=\"M4 9a8 8 0 1 1 1 9M4 3v6h6\"/>",
    "fullscreen": "<path d=\"M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6\"/>",
    "frame": "<rect x=\"2.5\" y=\"4\" width=\"19\" height=\"16\" rx=\"2\"/><path d=\"m3 16 5-5 4 4 3-3 6 6\"/><circle cx=\"15\" cy=\"9\" r=\"1.5\"/>",
    "help": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3v.5\"/>",
    "compass": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><path d=\"m15 9-2 4-4 2 2-4 4-2ZM12 1v3m0 16v3M1 12h3m16 0h3\"/>",
    "leaf": "<path d=\"M12 21v-7M12 15C8 15 3 12 2 7c3-4 7-4 10 0 3-4 7-4 10 0-1 5-6 8-10 8Z\"/><path d=\"m12 15-7-8m7 8L9 5m3 10 3-10m-3 10 7-8\"/>",
    "share": "<path d=\"M9 5H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7 16C7.8 9.6 11.8 6 17 6V2.5L23 8.5L17 14.5V11C12.5 11 9.7 12.7 7 16Z\" fill=\"currentColor\" stroke=\"none\"/>",
    "feedback": "<path d=\"M3 8h18v4H3zM5 12v9h14v-9M12 8v13\"/><path d=\"M12 8H8a3 3 0 1 1 3-3l1 3Zm0 0h4a3 3 0 1 0-3-3l-1 3Z\"/>"
  };
  const aliases = { lang:'language', light:'sun', theme:'colors', color:'colors', font:'type',
    size:'type', volume:'sound', effects:'chime', fx:'chime', animation:'motion',
    wish:'question', feedback:'feedback', custom:'settings', display:'frame' };
  const button = (parent, key) => {
    const el = make('button', parent);
    el.type = 'button';
    el.dataset.bfv = key;
    return el;
  };
  function make(tag, parent, cls) {
    const el = document.createElement(tag);
    if (cls) el.className=cls;
    if (parent) parent.append(el);
    return el;
  }
  const read = v => typeof v === 'function' ? v() : v;
  function icon(parent, name) {
    const k = aliases[name] || name;
    const el = make('span',parent,'bfv-icon');
    el.setAttribute('aria-hidden','true');
    // Only bundled SVG paths are inserted. All host-provided strings use textContent.
    const path = Object.hasOwn(shapes,k) ? shapes[k] : shapes.settings;
    el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+
      (k==='share'||k==='feedback'?'1.3':'1.65')+'" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
    return el;
  }
  function tag(el, label) {
    el.title=label;
    el.setAttribute('aria-label',label);
  }
  // Enhance in place. The server-rendered links still work without JS, and
  // the host keeps references to the original nodes when it changes language.
  const footers = new WeakMap();
  let openFooter = null;
  function setFooter(footer, expanded, restore = false) {
    const trigger = footers.get(footer);
    if (!trigger) return;
    if (expanded && openFooter && openFooter !== footer) setFooter(openFooter,false);
    const en = /^en\b/i.test(footer.closest('[lang]')?.lang || document.documentElement.lang);
    const label = expanded ? (en?'Hide footer links':'收起页脚') :
      (en?'Copyright, AI notice, terms, privacy, refunds and contact':'版权、AI 说明、条款、隐私、退款与联系');
    tag(trigger,label);
    trigger.setAttribute('aria-expanded',String(expanded));
    footer.dataset.bfvExpanded=String(expanded);
    if (expanded) openFooter=footer;
    else if (openFooter===footer) openFooter=null;
    if (restore) trigger.focus({preventScroll:true});
  }
  function prepareFooter(footer) {
    if (footers.get(footer)?.parentNode===footer) return;
    const trigger = button(null,'footer');
    trigger.className='bfv-foot-toggle';
    const mark=make('span',trigger,'bfv-credit');
    mark.setAttribute('aria-hidden','true');
    mark.textContent='©';
    icon(trigger,'right');
    footers.set(footer,trigger);
    trigger.addEventListener('click',event=>{
      event.stopPropagation();
      setFooter(footer,openFooter!==footer);
    });
    footer.prepend(trigger);
    setFooter(footer,false);
  }
  const initFooters = () => {
    // The public home and FAQ have their own language preference. Carry only
    // this page's display language when following a neutral Brothforge link.
    // The original, crawlable URL remains unchanged outside the activation.
    const carryLanguage = event => {
      const link=event.target?.closest?.('a[href]:not([download],[hreflang],[data-language])');
      if (!link || event.defaultPrevented) return;
      const raw=link.getAttribute('href');
      if (!raw?.startsWith('https://www.brothforge.com/')) return;
      let target;
      try { target=new URL(raw); } catch { return; }
      if (target.origin!=='https://www.brothforge.com' || target.searchParams.has('lang')) return;
      if (!/^\/(?:$|(?:terms|privacy|refund|copyright|contact)\/?$|faq\/(?!en(?:\/|$))(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+(?:\.html)?)?$)/.test(target.pathname)) return;
      const lang=/^en\b/i.test(document.documentElement.lang)?'en':'zh-CN';
      target.searchParams.set('lang',lang);
      const active=target.href;
      link.setAttribute('href',active);
      setTimeout(()=>{ if (link.getAttribute('href')===active) link.setAttribute('href',raw); },50);
    };
    document.addEventListener('click',carryLanguage,true);
    document.addEventListener('auxclick',carryLanguage,true);
    const selector='[data-bfv-footer]';
    const scan=parent=>{
      if(parent.matches?.(selector))prepareFooter(parent);
      for(const footer of parent.querySelectorAll(selector))prepareFooter(footer);
    };
    scan(document);
    const observer=new MutationObserver(changes=>{
      if(openFooter&&!openFooter.isConnected) openFooter=null;
      for(const {type,target,addedNodes} of changes) {
        if(type==='attributes') {
          for(const footer of document.querySelectorAll(selector))setFooter(footer,openFooter===footer);
        } else {
          if(target.matches?.(selector))prepareFooter(target);
          for(const node of addedNodes)if(node.nodeType===1)scan(node);
        }
      }
    });
    observer.observe(document.body,{subtree:true,childList:true});
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    const leave=e=>{if(openFooter&&!openFooter.contains(e.target))setFooter(openFooter,false)};
    document.addEventListener('pointerdown',leave,true);
    document.addEventListener('focusin',leave,true);
    document.addEventListener('keydown',e=>{
      if (!openFooter || e.key!=='Escape' || e.isComposing) return;
      e.preventDefault();e.stopPropagation();
      setFooter(openFooter,false,true);
    },true);
    window.addEventListener('pagehide',()=>{if(openFooter)setFooter(openFooter,false)});
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initFooters,{once:true});
  else initFooters();

  function mount(host, o={}) {
    if (!host || !document.body || !window.HTMLDialogElement || !HTMLDialogElement.prototype.show) return null;
    if (mounts.has(host)) return mounts.get(host);
    const uid = 'bfv-prefs-'+(++serial);
    const sound = o.sound && typeof o.sound.get==='function' && typeof o.sound.set==='function' ? o.sound : null;
    const bar = make('div',host,'bfv-bar');
    bar.setAttribute('role','group');
    const audio = sound && button(bar,'sound');
    const settings = button(bar,'settings');
    icon(settings,'more');
    settings.setAttribute('aria-haspopup','dialog');
    settings.setAttribute('aria-controls',uid);
    const dialog = make('dialog',document.body,'bfv-drawer');
    dialog.id=uid;
    const head = make('div',dialog,'bfv-head');
    const heading = make('h2',head,'bfv-title');
    heading.id=uid+'-name';
    heading.tabIndex=-1;
    dialog.setAttribute('aria-labelledby',heading.id);
    dialog.setAttribute('aria-modal','false');
    const dismiss = button(head,'close');
    icon(dismiss,'close');
    const panel = make('div',dialog,'bfv-panel');
    const list = make('div',panel,'bfv-list');
    const actions = make('div',panel,'bfv-actions');
    const tip = make('span',dialog,'bfv-hint');
    tip.setAttribute('aria-hidden','true');
    tip.hidden=true;
    let compact=false;
    function place() {
      if (!active) return;
      const rect=settings.getBoundingClientRect();
      const right=Math.max(4,document.documentElement.clientWidth-rect.right);
      const top=Math.max(4,Math.min(rect.top,innerHeight-110));
      dialog.style.setProperty('--bfv-from-top',top+'px');
      dialog.style.setProperty('--bfv-gutter',right+'px');
      dialog.style.setProperty('--bfv-slot',(rect.width||44)+'px');
      tip.hidden=true;
    }
    function hint(e){
      const target=e.target.closest?.('[data-bfv]');
      if(!compact||!target||target===dismiss||(e.type==='pointerover'&&e.pointerType==='touch'))return;
      const label=target.getAttribute('aria-label');
      if(!label)return;
      const rect=target.getBoundingClientRect();
      tip.lang=target.lang||dialog.lang;
      tip.textContent=label;
      tip.style.top=rect.top-dialog.getBoundingClientRect().top+rect.height/2+'px';
      tip.hidden=false;
    }
    for(const type of ['pointerover','focusin'])dialog.addEventListener(type,hint);
    for(const type of ['pointerout','focusout','pointercancel'])dialog.addEventListener(type,()=>{tip.hidden=true});
    panel.addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
    let dead=false, active=false, prior=null, en=false, signature=null, groups=[], busy=false;
    const tr=(zh,english)=>en?english:zh;
    const copy=value=>{ const v=read(value); return String(Array.isArray(v) ? (v[en?1:0]??v[0]) : (v??'')); };
    function after(effect) {
      if (effect && typeof effect.then==='function') {
        Promise.resolve(effect).then(()=>refresh(),()=>refresh());
      }
      refresh();
    }
    function paintAudio() {
      if (!audio) return;
      const enabled=!!sound.get();
      const key=enabled?'sound':'mute';
      if(audio.dataset.icon!==key) {
        audio.replaceChildren();
        icon(audio,key);
        audio.dataset.icon=key;
      }
      audio.setAttribute('aria-pressed',String(enabled));
      tag(audio,enabled?tr('关闭声音','Mute'):tr('打开声音','Turn sound on'));
    }
    function buildRow(row) {
      const item=make('div',list,'bfv-row');
      item.dataset.bfvRow=row.id;
      item.dataset.kind=row.type;
      const name=make('span',item,'bfv-name');
      if(!compact)icon(name,row.icon||row.id);
      const title=make('span',name);
      title.textContent=copy(row.label);
      const control=make('div',item,'bfv-control');
      const subkey='row-'+row.id;
      const b=()=>button(control,subkey);
      const state={row,update:()=>{}};
      if(row.type==='action' && row.element instanceof HTMLButtonElement) {
        // Move the host-owned button. Keep its listeners, localization and identity.
        row.element.dataset.bfv=subkey;
        control.append(row.element);
      } else if(row.type==='switch') {
        const sw=b();
        sw.setAttribute('role','switch');
        tag(sw,copy(row.label));
        if(compact)icon(sw,row.icon||row.id);
        else make('span',sw,'bfv-track').setAttribute('aria-hidden','true');
        sw.addEventListener('click',()=>after(state.row.set(!state.row.get())));
        state.update=()=>{
          const on=!!state.row.get();
          sw.setAttribute('aria-checked',String(on));
          if(compact&&(row.id==='light'||row.id==='lighting')) {
            sw.replaceChildren();
            icon(sw,on?'sun':'moon');
          }
        };
      } else if (row.type==='segments') {
        control.setAttribute('role','group');
        control.setAttribute('aria-label',copy(row.label));
        const choices=row.choices.map(([key,zh,english])=>{
          const opt=b();
          opt.textContent=tr(zh,english??zh);
          opt.dataset.bfvValue=String(key);
          opt.addEventListener('click',()=>after(state.row.set(key)));
          return [key,opt];
        });
        state.update=()=>{const v=state.row.get();for(const [k,el] of choices)el.setAttribute('aria-pressed',String(v===k))};
      } else if(row.type==='range') {
        const input=make('input',control);
        input.type='range';
        input.min=row.min??0;input.max=row.max??100;input.step=row.step??1;
        input.setAttribute('aria-label',copy(row.label));
        const value=make('output',control);
        value.setAttribute('aria-hidden','true');
        input.addEventListener('input',()=>{value.textContent=input.value;after(state.row.set(input.valueAsNumber))});
        state.update=()=>{input.value=state.row.get();value.textContent=input.value};
      } else {
        const action=b();
        const desc=make('span',action,'bfv-value');
        action.addEventListener('click',()=>{
          if(state.row.close!==false)close();
          after(state.row.run());
        });
        if(!compact)icon(action,'right');
        else if(row.id!=='language'&&row.id!=='lang')icon(action,row.icon||row.id);
        state.update=()=>{
          const value=copy(state.row.value),language=row.id==='language'||row.id==='lang';
          desc.textContent=language?tr('EN','中'):value;
          desc.hidden=compact&&!language;
          if(language)action.lang=tr('en','zh-CN');
          tag(action,language?tr('Switch to English','切换到中文'):copy(state.row.label)+(compact||!value?'':' · '+value));
        };
      }
      return state;
    }
    function action(key,label,hint,handler) {
      const a=typeof handler==='string'?make('a',actions):button(actions,key);
      a.dataset.bfv=key;
      if(a.tagName==='A') {
        a.href=handler;
        a.target='_top';
        a.addEventListener('click',()=>close());
      } else a.addEventListener('click',()=>{close();handler()});
      icon(a,key);
      if(!compact)make('span',a).textContent=label;
      tag(a,hint);
    }
    function renderRows() {
      const rows=(read(o.rows)||[]).filter(Boolean);
      const feedback=o.feedback===undefined?'https://www.brothforge.com/faq/'+(en?'en/':'')+'feedback#feedback-q01':o.feedback;
      const order=[...rows.filter(r=>r.group!=='audio'),...rows.filter(r=>r.group==='audio')];
      const next=JSON.stringify([en,!!o.share,feedback||null,order.map(r=>[r.id,r.type,r.group,copy(r.label),r.choices,r.min,r.max,r.step,r.icon])]);
      if(signature!==next) {
        const focus=dialog.contains(document.activeElement)?document.activeElement.closest('[data-bfv-row]')?.dataset.bfvRow:null;
        const y=panel.scrollTop;
        compact=order.length<=5&&order.every(row=>row.type==='action'||row.type==='switch');
        dialog.dataset.bfvStack=String(compact);
        tip.hidden=true;
        list.replaceChildren();actions.replaceChildren();
        let prev='';
        groups=order.map(row=>{
          const group=row.group||'display';
          if(prev&&prev!==group)make('div',list,'bfv-hair');
          prev=group;
          return buildRow(row);
        });
        if(o.share)action('share',tr('分享','Share'),tr('分享公开内容','Share this page'),o.share);
        if(feedback)action('feedback',tr('反馈赢回礼','Feedback & gifts'),tr('填写反馈赢「月度共创礼」','Feedback & monthly gifts'),feedback);
        list.hidden=!order.length;
        actions.hidden=!actions.childElementCount;
        signature=next;
        panel.scrollTop=y;
        if(focus)Array.from(list.children).find(el=>el.dataset.bfvRow===focus)?.querySelector('button,input')?.focus({preventScroll:true});
      }
      groups.forEach((state,i)=>{state.row=order[i];state.update()});
    }
    function refresh(){
      if (dead||busy)return;
      busy=true;
      try {
        en=/^en\b/i.test(read(o.lang)||document.documentElement.lang||'zh');
        const accent=read(o.accent);
        for (const el of [bar,dialog]) {
          el.lang=en?'en':'zh-CN';
          el.dataset.bfvDark=String(read(o.dark)!==false);
          if (/^#[\da-f]{6}$/i.test(accent))el.style.setProperty('--bfv-accent',accent);
          else el.style.removeProperty('--bfv-accent');
        }
        bar.setAttribute('aria-label',tr('页面控制','Page controls'));
        tag(settings,tr('设置','Settings'));
        settings.setAttribute('aria-expanded',String(dialog.open));
        heading.textContent=tr('设置','Settings');
        tag(dismiss,tr('收起设置','Close settings'));
        paintAudio();
        if (active)renderRows();
      } finally { busy=false }
    }
    function outside(event) {
      if(active&&!bar.contains(event.target)&&!dialog.contains(event.target))close(false);
    }
    function open(){
      if(dead||active||!dialog.isConnected)return;
      prior=document.activeElement;
      if(!bar.contains(prior))prior=settings;
      active=true;
      try {
        o.onOpen?.();
        refresh();
        panel.scrollTop=0;
        place();
        // A vertical toolbar must leave the adjacent sound control interactive.
        dialog.show();
        settings.tabIndex=-1;
        document.addEventListener('pointerdown',outside,true);
        document.addEventListener('focusin',outside,true);
        window.addEventListener('resize',place);
        window.visualViewport?.addEventListener('resize',place);
        settings.setAttribute('aria-expanded','true');
        heading.focus({preventScroll:true});
      } catch(error) {
        close();
        throw error;
      }
    }
    function close(restore=true){
      if(!active)return;
      active=false;
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside,true);
      settings.removeAttribute('tabindex');
      window.removeEventListener('resize',place);
      window.visualViewport?.removeEventListener('resize',place);
      tip.hidden=true;
      if(dialog.open)dialog.close();
      settings.setAttribute('aria-expanded','false');
      o.onClose?.();
      if(restore&&prior?.isConnected)prior.focus({preventScroll:true});
      prior=null;
    }
    const destroy=()=>{
      if(dead)return;
      dead=true;
      close(false);
      document.removeEventListener('fullscreenchange',moveDialog);
      window.removeEventListener('pagehide',pageHide);
      dialog.remove();bar.remove();
      mounts.delete(host);
    };
    const pageHide=()=>close(false);
    const moveDialog=()=>{
      const parent=document.fullscreenElement?.contains(host)?document.fullscreenElement:document.body;
      if(dialog.parentNode===parent)return;
      close(false);parent.append(dialog);
    };
    document.addEventListener('fullscreenchange',moveDialog);
    window.addEventListener('pagehide',pageHide);
    moveDialog();
    audio?.addEventListener('click',()=>after(sound.set(!sound.get())));
    settings.addEventListener('click',()=>active?close():open());
    dismiss.addEventListener('click',()=>close());
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    dialog.addEventListener('close',()=>{if(!dialog.open)close()});
    dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
    for(const el of [bar,dialog]) {
      for(const name of ['click','pointerdown','pointerup','keydown','keyup']) {
        el.addEventListener(name,e=>{
          if(active&&name==='keydown'&&!e.isComposing&&e.target.localName!=='input'&&
            ['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
            const buttons=Array.from(dialog.querySelectorAll('button,a,input')).filter(item=>item.getClientRects().length&&!item.disabled);
            const at=buttons.indexOf(document.activeElement),n=buttons.length;
            const idx=e.key==='Home'?0:e.key==='End'?n-1:(at+(e.key==='ArrowUp'?-1:1)+n)%n;
            e.preventDefault();buttons[idx]?.focus();
          }
          // Once this toolbar is closed, Escape belongs to the host (e.g. its open directory).
          if(name==='keydown'&&e.key==='Escape'&&!e.isComposing){
            if(!active)return;
            e.preventDefault();close();
          }
          e.stopPropagation();
        });
      }
    }
    const api={refresh,open,close,destroy,element:bar,dialog};
    mounts.set(host,api);
    try { refresh() } catch(error) { destroy();throw error }
    return api;
  }
  window.BrothforgeVisitor=Object.freeze({mount});
})();
