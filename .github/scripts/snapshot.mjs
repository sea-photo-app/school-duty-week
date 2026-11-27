// Only fields intentionally available in the public journal may enter a Pages artifact.
import {writeFile} from 'node:fs/promises'
const response=await fetch('https://bdoknayhprgnelogpydt.supabase.co/functions/v1/journal/state',{signal:AbortSignal.timeout(20000)})
if(!response.ok)throw Error('Public state unavailable: '+response.status)
const data=await response.json()
if(data.session || !Array.isArray(data.students) || !Array.isArray(data.totals) || !data.rules?.current)throw Error('Invalid public state')
const select=(row,keys)=>Object.fromEntries(keys.map(key=>[key,row[key]]))
const ruleFields=['regular','strict','appeal','reward']
const rules={version:data.rules.version,current:select(data.rules.current,ruleFields)}
if(data.rules.previous){rules.previous=select(data.rules.previous,ruleFields);rules.created=data.rules.created}
await writeFile(process.argv[2],JSON.stringify({asOf:new Date().toISOString(),students:data.students.map(row=>select(row,['id','name','post','badge'])),totals:data.totals.map(row=>select(row,['student','kind','n'])),closed:!!data.closed,rules,session:null}))
