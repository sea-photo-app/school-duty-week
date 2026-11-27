// Only fields intentionally available in the public journal may enter a Pages artifact.
import {writeFile} from 'node:fs/promises'
async function loadSnapshot(url, timeout) {
  const response = await fetch(url, {signal: AbortSignal.timeout(timeout)})
  if (!response.ok) throw Error('Public state unavailable: ' + response.status)
  const data = await response.json()
  if (data.session || !Array.isArray(data.students) || !Array.isArray(data.totals) || !data.rules?.current) throw Error('Invalid public state')
  return data
}

let data
try {
  data = await loadSnapshot('https://bdoknayhprgnelogpydt.supabase.co/functions/v1/journal/state', 12000)
} catch (error) {
  console.warn('Could not refresh public snapshot: ' + error.message)
  try {
    data = await loadSnapshot('https://dezhurstvo.runs-at.dev/public-state.json', 8000)
    if (!data.asOf || !Number.isFinite(Date.parse(data.asOf))) throw Error('Previous snapshot has no timestamp')
  } catch (fallbackError) {
    console.warn('Publishing without a public snapshot: ' + fallbackError.message)
    process.exit(0)
  }
}
const select=(row,keys)=>Object.fromEntries(keys.map(key=>[key,row[key]]))
const ruleFields=['regular','strict','appeal','reward']
const rules={version:data.rules.version,current:select(data.rules.current,ruleFields)}
if(data.rules.previous){rules.previous=select(data.rules.previous,ruleFields);rules.created=data.rules.created}
await writeFile(process.argv[2],JSON.stringify({asOf:data.asOf||new Date().toISOString(),students:data.students.map(row=>select(row,['id','name','post','badge'])),totals:data.totals.map(row=>select(row,['student','kind','n'])),week:data.week,weekNumber:data.weekNumber,closed:!!data.closed,rules,session:null}))
