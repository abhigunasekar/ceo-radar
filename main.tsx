/// <reference types="vite/client" />
import React,{useState,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Radar,Building2,Users,BriefcaseBusiness,ArrowUpRight,Sun,Moon,Settings2,Search,Bookmark,Download,SlidersHorizontal,X,Activity,ChevronDown,ChevronsUpDown,ArrowRight,Target,GraduationCap} from 'lucide-react'
import {LineChart,Line} from 'recharts'
import {weights,rank,today} from './scores'
import './style.css'
const tabs=['Companies','Opportunities','People'],icons=[Building2,BriefcaseBusiness,Users],metrics=['Exit','Fit','Relationship']
const columns=[
'Name Exit CEO directCount mckCount momentum hbsCount density recent open industry location size stage ownership business change site',
'Name Fit CEO company access location pay posted first seniority pl exec hbsCount mckCount flags status source why',
'Name Relationship company title hbs mck location career focus other why topic linkedin source']
const labels:any={Exit:'Exit score',CEO:'CEO potential',Relationship:'Priority',Fit:'Personal fit',year:'HBS class',possibleExit:'Unverified direct exit',directCount:'Direct exits',mckCount:'McK alumni',momentum:'Hiring Δ',hbsCount:'HBS alumni',open:'Roles',location:'Location',pl:'P&L',exec:'CEO access',site:'Website',source:'Source',hbs:'HBS',mck:'McKinsey',first:'Discovered',other:'Other Harvard',business:'Business model',density:'HBS / size',recent:'Recent exits',change:'Rank Δ',pay:'Compensation',access:'Career stage',why:'Rationale',topic:'Conversation starter'}
const label=k=>labels[k]||k
function download(data,file){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function link(x,k){return k==='linkedin'?x.linkedin||'https://www.linkedin.com/search/results/people/?keywords='+encodeURIComponent(x.name+' '+x.company):x[k]}
function external(url,title){return /^https:\/\//.test(url||'')?<a href={url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>{title} ↗</a>:'—'}
function App({db}:{db:any}){
 const [prefs,save]=useState<any>(()=>JSON.parse(localStorage.getItem('radar-v1')||'{}'))
 const [tab,T]=useState(0),[q,Q]=useState(''),[filters,F]=useState<any>({}),[show,S]=useState(false),[sort,O]=useState(''),[asc,A]=useState(false),[panel,P]=useState<any>(null),[actions,H]=useState(true)
 const w=prefs.weights||weights
 const lists=useMemo(()=>rank(db,w),[w]),[cs,js,ps]=lists
 const change=(p)=>{let v={...prefs,...p};localStorage.setItem('radar-v1',JSON.stringify(v));save(v)}
 const personal=x=>prefs[x.id]||{}
 const update=(x,p)=>change({[x.id]:{...personal(x),...p}})
 const select=i=>{T(i);F({});O('');S(false)}
 const open=x=>P(x.id)
 const selected=lists.flat().find(x=>x.id===panel)
 const value=(x,k)=>k==='Name'?x.name:k==='linkedin'?link(x,k):x[k]?.details?x[k].value:x[k]
 const cols=columns[tab].split(' ')
 const query=q.toLowerCase().trim()
 const matches=x=>Object.values(x).join(' ').toLowerCase().includes(query)
 const filtered=lists[tab].filter(x=>matches(x)&&Object.entries(filters).every(([k,v]:any)=>!v||
 (k==='saved'?personal(x).star:k==='days'?x.posted&&Date.now()-Date.parse(x.posted)<v*86400000:k==='group'?({'Direct exits':x.direct,HBS:x.hbs,McKinsey:x.mck,Both:x.hbs&&x.mck,Executive:/head|chief|CEO|president|director|partner|founder/i.test(x.title),'CEO / founder':/CEO|founder/i.test(x.title),'Operating partner':/operating partner/i.test(x.title),'General manager':/general manager/i.test(x.title)})[v]:k==='pay'?x.pay&&(v==='Disclosed'||Number(x.pay.replaceAll(',','').replace(/(\d+)K/gi,'$1000').match(/\d{5,}/)?.[0])>=+v):['CEO','Exit','recent','open','hbsCount'].includes(k)?value(x,k)>=+v:String(x[k])===v)))
 if(sort)filtered.sort((a,b)=>{const l=value(a,sort),r=value(b,sort);return l==null?1:r==null?-1:(asc?1:-1)*String(l).localeCompare(String(r),'en',{numeric:true})})
 const csv=()=>download([cols,...filtered.map(x=>cols.map(k=>value(x,k)))].map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n'),'radar.csv')
 const bookmark=x=><button aria-label="Bookmark" onClick={e=>{e.stopPropagation();update(x,{star:!personal(x).star})}}><Bookmark size={15} fill={personal(x).star?'currentColor':'none'}/></button>
 const cell=(x,k)=>{
 let v=value(x,k)
 if(k==='density'&&v)return (v*100).toFixed(2)+'%'
 if(k==='Name')return <button className="identity" onClick={()=>open(x)}><span className={'tile t'+(x.name.charCodeAt(0)%5)}>{x.name.split(/\s/).slice(0,2).map(z=>z[0]).join('').toUpperCase()}</span><span>{x.name}<small>{x.role||x.title||x.industry}</small></span></button>
 if(x[k]?.details)return v==null?'—':<button className="score" title={'Evidence coverage '+x[k].confidence+'%'} onClick={()=>open(x)}>{v}<i><b style={{width:v+'%'}}/></i>{x[k].confidence<60?'*':''}</button>
 if(k==='momentum'&&v!=null)return <div className="flex items-center gap-2">{v>0?'+':''}{v}<LineChart width={56} height={22} data={Object.values(x.history).map(y=>({y}))}><Line dataKey="y" dot={false} stroke="var(--accent)" isAnimationActive={false}/></LineChart></div>
 if(['site','source','linkedin','careers'].includes(k))return external(link(x,k),k==='linkedin'?x.linkedin?'LinkedIn':'LinkedIn search':k==='source'&&x.role?'Apply':label(k))
 if(k==='company')return <button onClick={e=>{e.stopPropagation();P(v)}}>{v}</button>
 return v===true?'Yes':v||v===0?v:'—'
 }
 const date=new Date(db.updated)
 const stale=Date.now()-+date>36*3600000
 const metricsList=[cs,ps.filter(x=>x.direct),js,ps.filter(x=>x.hbs)]
 const failures=Object.values(db.health).filter(x=>x!=='OK').length
 const opts:any={group:['Direct exits','HBS','McKinsey','Both','CEO / founder','General manager','Operating partner','Executive'],days:[7,14,30,60],pay:['Disclosed',100000,150000,200000],CEO:[60,70,80,90],Exit:[30,50,70],recent:[1,2],hbsCount:[1,2],open:[1,3,5]}
 const related=selected&&lists.flat().filter(y=>y.company===selected.company&&y.id!==selected.id)
 return <div className={prefs.light?'light':''} onKeyDown={e=>{if(e.key==='Escape')P(null)}}>
 <header><div className="wrap flex items-center gap-5"><strong><Radar size={27}/>CEO Radar</strong><nav>{tabs.map((n,i)=>{const Icon=icons[i];return <button key={n} className={i===tab?'on':''} onClick={()=>select(i)}><Icon size={16}/>{n}{q?' '+lists[i].filter(matches).length:''}</button>})}</nav>
 <div className="grow"/><button aria-label="Theme" onClick={()=>change({light:!prefs.light})}>{prefs.light?<Moon/>:<Sun/>}</button><button aria-label="Settings" onClick={()=>P('settings')}><Settings2/></button></div></header>
 <main className="wrap">
 <section className="intro flex justify-between items-center flex-wrap gap-2"><div><small>{date.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'America/Chicago'})}</small><h1>Daily briefing</h1></div><button onClick={()=>P('health')}><span className={stale?'warn':'dot'}/>{stale?'Stale · ':''}Updated {date.toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} CT · {failures} source alerts <ChevronDown/></button></section>
 <div className="stats box">{metricsList.map((l,i)=>{const Icon=[Building2,Activity,BriefcaseBusiness,GraduationCap][i];return <button key={i} onClick={()=>{select([0,2,1,2][i]);if(i===3)F({group:'HBS'});if(i===1)F({group:'Direct exits'})}}><small><Icon/>{['Companies tracked','Verified direct moves','Active opportunities','HBS alumni'][i]}</small><strong>{l.length}</strong><span>+{l.filter(x=>x.first===today()).length} today</span></button>})}</div>
 <section className="box action"><button className="full" onClick={()=>H(!actions)}><Target/>Today’s highest-priority actions <ChevronDown className="ml-auto"/></button>
 {actions&&<div className="grids">{lists.map((list,i)=><div key={i}><small>{['Investigate','Consider','Connect'][i]}</small>{[...list].sort((a,b)=>Number(b.first===today()||b.change>0)-Number(a.first===today()||a.change>0)).slice(0,3).map(x=><button key={x.id} onClick={()=>open(x)}><div>{x.change>0?'↑ '+x.change+' ':''}{x.name}<small>{x.why}</small></div><ArrowUpRight/></button>)}</div>)}</div>}</section>
 <div className="tools flex items-center gap-2 flex-wrap"><h2>{tabs[tab]} <small>{filtered.length}</small></h2><div className="grow"/><label className="control"><Search/><input placeholder="Search all tabs" value={q} onChange={e=>Q(e.target.value)}/></label><button className="control" onClick={()=>S(!show)}><SlidersHorizontal/>Filters</button><button className="control" aria-label="Saved" onClick={()=>F({...filters,saved:!filters.saved})}><Bookmark fill={filters.saved?'currentColor':'none'}/></button><button className="control" onClick={csv}><Download/>CSV</button></div>
 {q&&<div className="flex gap-3 flex-wrap">{lists.flat().filter(matches).slice(0,6).map(x=><button key={x.id} onClick={()=>open(x)}>{x.name} ↗</button>)}</div>}
 {(show||Object.values(filters).some(Boolean))&&<div className="flex flex-wrap gap-2 my-3">{['industry','location',...['size stage ownership CEO Exit recent hbsCount open','role seniority pay days access company','group company'][tab].split(' ')].map(k=><select key={k} value={filters[k]||''} onChange={e=>F({...filters,[k]:e.target.value})}><option value="">{label(k)}</option>{(opts[k]||[...new Set(lists[tab].map(x=>x[k]).filter(Boolean))].sort()).map(v=><option key={v} value={v}>{label(k)} · {v}{typeof v==='number'&&opts[k]&&k!=='days'?'+':''}</option>)}</select>)}<button onClick={()=>F({})}>Clear filters</button></div>}
 <div className="box scroll"><table><thead><tr><th>#</th>{cols.map(k=><th key={k}><button onClick={()=>{A(sort===k?!asc:k==='Name');O(k)}}>{k==='Name'?['Company','Opportunity','Leader'][tab]:label(k)}{k===sort?asc?' ↑':' ↓':<ChevronsUpDown size={12}/>}</button></th>)}<th/></tr></thead>
 <tbody>{filtered.map((x,i)=><tr key={x.id} onClick={()=>open(x)}><td>{i+1}</td>{cols.map(k=><td key={k}>{cell(x,k)}</td>)}<td>{bookmark(x)}</td></tr>)}</tbody></table>{!filtered.length&&<p>No matches. Try clearing filters or searching another tab.</p>}</div>
 <footer>* Limited evidence · — Unknown · Observed moves only, coverage is incomplete. <button onClick={()=>P('settings')}>Scoring & privacy ↗</button></footer>
 </main>
 {panel&&<div className="mask" onClick={()=>P(null)}><aside onClick={e=>e.stopPropagation()}><button aria-label="Close" className="float-right" autoFocus onClick={()=>P(null)}><X/></button>
 {panel==='settings'?<><h2>Scoring & privacy</h2><p>Heuristics, not probabilities. Unknown inputs are excluded. Coverage is the share of weights supported by inputs including inferences. Fit favors technical, financial and operating work. Career stage is inferred from title and experience requirements. Verify seniority and scope directly. Under 60% is limited. HBS tiers precede relationship scores. Weights are normalized automatically.</p>
 <button className="control" onClick={()=>download(JSON.stringify(prefs),'private-radar.json')}>Export private JSON</button>
 {Object.keys(weights).map(k=><section key={k}><h3>{k}</h3>{Object.keys(w[k]).map(t=><label key={t}>{t}<input type="number" min="0" max="100" value={w[k][t]} onChange={e=>change({weights:{...w,[k]:{...w[k],[t]:Math.min(100,Math.max(0,+e.target.value))}}})}/></label>)}</section>)}<button onClick={()=>change({weights})}>Reset weights</button></>:panel==='health'?<><h2>Source health</h2><p>Last successful run {db.updated}. Unavailable feeds retain records for up to three days. A successful scan does not imply full coverage.</p>{Object.keys(db.health).map(k=><label key={k}>{k}<span>{db.health[k]}</span></label>)}<h3>Unverified news leads</h3>{Object.keys(db.leads||{}).reverse().map(k=><p key={k}>{external(db.leads[k],k)}</p>)}</>:selected&&<>
 <small>{selected.status}</small><h2>{selected.name} {bookmark(selected)}</h2><p>{selected.why}</p>
 <div className="flex gap-4 flex-wrap my-4">{cell(selected,'source')}{selected.tier&&cell(selected,'linkedin')}{selected.careers&&cell(selected,'careers')}</div>
 {['company','title','business','ownership','industry','location','stage','size','career','other','hbs','year','mck','direct','possibleExit','topic','access','pay','posted','first','checked','flags','proxy'].filter(k=>selected[k]&&selected[k]!==selected.id).map(k=><label key={k}>{k==='direct'?'Direct exit year':k==='proxy'?'CEO score role proxy':label(k)}<span>{cell(selected,k)}</span></label>)}
 {selected.evidence?.filter(Boolean).map(v=><p key={v}>…{v}…</p>)}
 {selected.site&&<p>Path hypothesis · {selected.industry==='Private equity'?'Move from portfolio work into a portfolio company GM seat. Ask who owns the integration budget.':'Use '+selected.business+' as a starting point. Test whether operators can own pricing, hiring and unit economics.'}</p>}
 {selected.history&&<><h3>Observed hiring</h3>{Object.entries(selected.history).length?Object.entries(selected.history).slice(-7).map(([d,n]:any)=><label key={d}>{d}<span>{n} relevant openings</span></label>):<p>No verified feed history yet.</p>}</>}
 <h3>Private workspace</h3><select value={personal(selected).status||''} onChange={e=>update(selected,{status:e.target.value})}>{(selected.tier?'Not contacted|Connection requested|Connected|Meeting scheduled|Meeting completed|Follow-up required':selected.role?'Review|Applied|Interviewing|Offer|Closed':'Research|Watching|Pass').split('|').map(s=><option key={s}>{s}</option>)}</select>
 <textarea placeholder="Private notes · stored in this browser" value={personal(selected).notes||''} onChange={e=>update(selected,{notes:e.target.value})}/>
 {Object.keys(weights).filter(k=>selected[k]).map(k=><details key={k}><summary>{k} · {selected[k].value??'—'} / 100 · {selected[k].confidence}% coverage</summary>{selected[k].details.map(d=><label key={d.key}>{d.key} × {d.weight}<span>{d.v??'Unknown'}</span></label>)}</details>)}
 <h3>Related intelligence</h3>{related.map(x=><button className="full" key={x.id} onClick={()=>{open(x);document.querySelector('aside')?.scrollTo(0,0)}}>{x.name} <ArrowRight/></button>)}
 </>}</aside></div>}
 </div>
}
fetch('./data.json',{cache:'no-cache'}).then(r=>r.json()).then(db=>createRoot(document.getElementById('root')!).render(<App db={db}/>)).catch(()=>document.body.innerText='Unable to load intelligence. Please reload.')
