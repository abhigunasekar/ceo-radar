import {rank,weights,today,score} from './scores.ts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
for(const w of Object.values(weights)){
 assert.equal(Object.values(w).reduce((a,b)=>a+b),100)
 assert.equal(score(w,[]).value,null)
 assert.equal(score(w,[70]).value,70)
}
const path='public/data.json'
const db=JSON.parse(fs.readFileSync(path))
const lists=rank(db,weights)
for(const [index,rows] of lists.entries()){
 for(const [i,x] of rows.entries()){
 const target=[db.companies,db.jobs,db.people][index][x.id]
 if(target.ranked!==today())target.previous=target.rank??null
 target.rank=i+1
 target.ranked=today()
 target.change=target.previous?target.previous-target.rank:null
 }
}
if(!process.argv.includes('--test'))fs.writeFileSync(path,JSON.stringify(db,null,1))
