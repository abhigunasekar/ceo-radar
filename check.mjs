import {createServer} from "vite";const server=process.argv[2]?null:await createServer();await server?.listen()
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
const page=await b.newPage()
page.on('pageerror',e=>console.log(e.message))
await page.goto(process.argv[2]||'http://localhost:5173/ceo-radar/')
await page.waitForSelector('tbody tr',{timeout:10000})
for(const n of ['Companies','Opportunities','People']){
 await page.locator('nav button').filter({hasText:n}).click()
 console.log(n,await page.locator('tbody tr').count(),await page.locator('tbody tr').first().innerText())
 if(n==='Opportunities'){
 const apply=page.locator('tbody a').first()
 const url=await apply.getAttribute('href')
 assert(url.startsWith('https://'))
 if(process.argv[2]){
 const target=await b.newPage()
 const response=await target.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
 console.log('Employer link',response.status(),await target.title())
 await target.close()
 }
}
await page.locator('.identity').first().click()
 await page.locator('textarea').fill('test')
 await page.getByLabel('Close',{exact:true}).click()
}
await page.setViewportSize({width:390,height:840})
assert(await page.evaluate(()=>document.body.scrollWidth<=390))
await page.getByPlaceholder('Search all tabs').fill('Rivera')
assert.equal(await page.locator('tbody tr').count(),1)
}finally{await b.close();await server?.close()}
