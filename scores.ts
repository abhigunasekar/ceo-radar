export const weights:any={
 CEO:{'P&L':25,Executive:20,Growth:15,Outcomes:15,Capital:10,Fit:10,Autonomy:5},
 Exit:{'Recent direct':35,Alumni:20,Momentum:20,Responsibility:15,Density:10},
 Fit:{Trajectory:30,Background:25,Accessibility:20,Industry:15,Network:10},
 Relationship:{HBS:30,Authority:20,Company:20,Trajectory:15,McKinsey:10,Insight:5}}
export function score(w:any,signals:any[]){
 let possible=0,known=0,total=0
 const details=Object.keys(w).map((key,i)=>{
 const weight=+w[key],v=signals[i]
 possible+=weight
 if(v!=null){known+=weight;total+=weight*v}
 return {key,weight,v}
 })
 return {value:known?Math.round(total/known):null,confidence:possible?Math.round(100*known/possible):0,details}
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date())
export function rank(db:any,w:any){
 const rows=(o:any)=>Object.entries(o).map(([id,x]:any):any=>({id,...x}))
 const people=rows(db.people),jobs=rows(db.jobs).filter(x=>x.active&&x.checked>=new Date(Date.now()-3*86400000).toISOString().slice(0,10))
 const companies=rows(db.companies)
 for(const c of companies){
 const p=people.filter(x=>x.company===c.id),j=jobs.filter(x=>x.company===c.id)
 const h=p.filter(x=>x.hbs).length,m=p.filter(x=>x.mck).length,d=p.filter(x=>x.direct).length,r=p.filter(x=>x.direct>=+today().slice(0,4)-1).length
 const hist=Object.values(c.history||{}) as number[]
 const momentum=hist.length>1?hist.at(-1)!-hist.at(-2)!:null
 const fit=/AI|Software|Fintech|equity|capital/i.test(c.industry)?95:75
 const cap=/equity|capital|acquisition/i.test(c.industry+c.business)
 const leader=p.some(x=>/head|partner|director/i.test(x.title))
 const base={hbsCount:h||null,mckCount:m||null,industry:c.industry,company:c.id}
 Object.assign(c,base,{name:c.id,directCount:d||null,recent:r||null,open:j.length||null,momentum,density:h&&c.size?h/c.size:null,why:p.length?p[0].name+' · '+p[0].focus:j.length?j.length+' openings including '+j[0].role:c.business})
 c.Exit=score(w.Exit,[r?Math.min(100,50*r):null,m?Math.min(100,m*30):null,momentum==null?null:Math.min(100,Math.max(0,50+momentum*10)),m&&leader?90:null,m&&c.size?Math.min(100,10000*m/c.size):null])
 for(const x of j){
 const [pl,exec,years,capital]=x.evidence
 const gm=/General Manager|President|Business Unit/.test(x.role),staff=/Chief of Staff/.test(x.role)
 const stretch=gm||/director|head of|vice president|principal/i.test(x.title)||parseInt(years?.match(/(\d+)\+? years/i)?.[1]||'0')>=7
 const match=/AI |Corporate Development|Strategy|Business Operations|Portfolio/.test(x.role)?95:80
 Object.assign(x,base,{name:x.title,access:stretch?'Aspirational':'Explore now',seniority:stretch?'Senior':/manager|lead/i.test(x.title)?'Manager / lead':'Review',pl:pl?'Mentioned':gm?'Likely':'',exec:exec?'Direct language':staff?'Likely':'',why:(gm?'Investigate unit economics and decision rights':staff?'Test access to executive decisions':capital?'Examine capital deployment':x.role+' · assess scope for operating ownership')+' at '+c.id})
 x.CEO=score(w.CEO,[pl?90:gm?85:45,exec?100:staff?90:gm?85:55,c.stage==='Growth'?80:null,leader?80:null,capital?100:cap||x.role==='Corporate Development'?85:null,match,gm?95:55])
 x.Fit=score(w.Fit,[gm?100:staff?95:80,match,stretch?30:75,fit,h?90:null])
 }
 const best=j.sort((a,b)=>b.CEO.value-a.CEO.value)[0]
 c.CEO=best?.CEO||score(w.CEO,[null,leader?80:null,c.stage==='Growth'?80:null,leader?80:null,cap?90:null,fit,null])
 c.proxy=best?.title
 for(const x of p){
 const top=/CEO|founder|president|general manager|operating partner/i.test(x.title),senior=top||/head|director|partner|principal/i.test(x.title)
 x.tier=x.hbs?(x.mck&&senior?1:top?2:3):x.mck&&senior?4:/talent|recruit/i.test(x.title)?5:6
 x.Relationship=score(w.Relationship,[x.hbs?100:null,top?100:senior?85:55,fit,top?100:senior?75:null,x.mck?100:null,x.focus?90:null])
 Object.assign(x,base,{name:x.id,why:(x.hbs?'HBS · ':'')+x.focus,topic:'Which decisions in '+x.focus.toLowerCase()+' prepared you to own a business result?'})
 }
 }
 const order=(a,b,k)=> (b[k].value??-1)-(a[k].value??-1)||b[k].confidence-a[k].confidence
 companies.sort((a,b)=>order(a,b,'Exit')||order(a,b,'CEO'))
 jobs.sort((a,b)=>order(a,b,'Fit')||order(a,b,'CEO'))
 people.sort((a,b)=>a.tier-b.tier||order(a,b,'Relationship'))
 jobs.forEach(x=>x.flags=[x.first===today()?'New':'',x.Fit.value>=85?'High priority':'',x.hbsCount?'HBS connection available':'',x.mckCount?'Former McKinsey talent present':'',x.pl?'P&L potential':'',x.exec==='Direct language'?'Direct CEO / founder exposure':''].filter(Boolean).join(' · '))
 return [companies,jobs,people]
}
