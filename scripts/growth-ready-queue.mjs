import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const repo='Emmakex/ia-empleado-web';
const root='content/growth';
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const keyPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const dateOf=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const branchFor=day=>'content/ready-growth-'+day;
function run(cmd,args){return execFileSync(cmd,args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();}
const git=(...args)=>run('git',args);
const api=(endpoint)=>JSON.parse(run('gh',['api','repos/'+repo+'/'+endpoint]));
const output=(values)=>fs.appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(values).map(([k,v])=>k+'='+v+'\n').join(''));
function choose(prs,day){
  const matches=prs.filter(p=>p.state==='open'&&!p.draft&&p.base?.ref==='main'&&p.head?.repo?.full_name===repo&&p.head.ref===branchFor(day));
  assert(matches.length===1,'Expected one ready same-repository editorial PR for '+day+'; found '+matches.length);
  return matches[0];
}
function checkFile(files,day){
  assert(files.length===1&&files[0].status==='added','Only one newly added editorial file is allowed');
  const file=files[0].filename;
  assert(new RegExp('^content/growth/daily/'+day+'-[a-z0-9]+(?:-[a-z0-9]+)*\\.(articles|landings)\\.json$').test(file),'Wrong date or editorial path');
  return file;
}
function checkRecord(records,file,day,existing){
  assert(Array.isArray(records)&&records.length===1,'Expected exactly one bilingual record');
  const a=records[0];
  assert(a&&keyPattern.test(a.key)&&a.publishedAt===day&&a.updatedAt===day,'Invalid record or editorial dates');
  assert(file===root+'/daily/'+day+'-'+a.key+(file.endsWith('.articles.json')?'.articles.json':'.landings.json'),'Record key must match filename');
  assert(!existing.some(x=>x.key===a.key),'Existing owner key');
  for(const locale of ['es','en']){
    assert(typeof a.slugs?.[locale]==='string'&&keyPattern.test(a.slugs[locale]),'Invalid locale slug');
    assert(typeof a.editorial?.primaryKeyword?.[locale]==='string'&&a.editorial.primaryKeyword[locale].trim(),'Missing keyword');
    const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    assert(!existing.some(x=>x.slugs?.[locale]===a.slugs[locale]||norm(x.title?.[locale])===norm(a.title?.[locale])||norm(x.editorial?.primaryKeyword?.[locale])===norm(a.editorial.primaryKeyword[locale])),'Duplicate title, slug or keyword: '+locale);
  }
  assert(Array.isArray(a.editorial?.researchBasis)&&a.editorial.researchBasis.some(x=>typeof x==='string'&&x.trim()),'Missing editorial research evidence');
  return a;
}
if(process.argv.includes('--self-test')){
  const day='2026-12-08', file=root+'/daily/'+day+'-test-owner.articles.json';
  const p={state:'open',draft:false,base:{ref:'main'},head:{repo:{full_name:repo},ref:branchFor(day)}};
  assert.equal(dateOf(new Date('2026-12-07T23:15:00Z')),day);
  assert.equal(choose([p],day),p);
  assert.throws(()=>choose([{...p,draft:true}],day));
  assert.throws(()=>choose([{...p,head:{...p.head,repo:{full_name:'fork/repo'}}}],day));
  assert.throws(()=>choose([p,p],day));
  assert.equal(checkFile([{status:'added',filename:file}],day),file);
  assert.throws(()=>checkFile([{status:'modified',filename:file}],day));
  assert.throws(()=>checkFile([{status:'added',filename:'scripts/evil.mjs'}],day));
  assert.throws(()=>checkFile([{status:'added',filename:file},{status:'added',filename:'README.md'}],day));
  const a={key:'test-owner',publishedAt:day,updatedAt:day,slugs:{es:'prueba',en:'test'},title:{es:'Prueba',en:'Test'},editorial:{primaryKeyword:{es:'prueba de cola',en:'queue test'},researchBasis:['Evidence']}};
  assert.equal(checkRecord([a],file,day,[]),a);
  assert.throws(()=>checkRecord([a],file,day,[a]));
  assert.throws(()=>checkRecord([{...a,publishedAt:'2026-12-07'}],file,day,[]));
  console.log('PASS Madrid scheduling, trusted PR, file scope, date, and duplicate guards');
  process.exit(0);
}
function requireCi(pr){
  const runs=api('actions/workflows/growth-content-ci.yml/runs?event=pull_request&head_sha='+pr.head.sha+'&per_page=100').workflow_runs;
  const exact=runs.find(r=>r.head_sha===pr.head.sha&&r.head_branch===pr.head.ref&&r.event==='pull_request');
  assert(exact?.status==='completed'&&exact.conclusion==='success','Exact Growth Content CI is not successful for '+pr.head.sha);
}
function inventory(){
  const files=['articles.json','landings.json','incremental-articles.json','incremental-landings.json'].map(n=>root+'/'+n);
  files.push(...fs.readdirSync(root+'/daily').filter(n=>/\.(articles|landings)\.json$/.test(n)).map(n=>root+'/daily/'+n));
  return files.flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')));
}
const day=dateOf();
assert(dayPattern.test(day));
if(process.argv[2]==='prepare'){
  const base=git('rev-parse','HEAD');
  const existing=inventory();
  if(existing.some(a=>a.publishedAt===day)){
    console.log('An editorial owner already exists for '+day);
    output({ready:false,date:day});process.exit(0);
  }
  const prs=JSON.parse(run('gh',['api','--paginate','--slurp','repos/'+repo+'/pulls?state=open&base=main&per_page=100'])).flat();
  const p=choose(prs,day);
  assert(Number.isSafeInteger(p.number)&&/^[a-f0-9]{40}$/.test(p.head.sha));
  const file=checkFile(api('pulls/'+p.number+'/files?per_page=100'),day);
  requireCi(p);
  git('fetch','--no-tags','origin','refs/pull/'+p.number+'/head');
  assert.equal(git('rev-parse','FETCH_HEAD'),p.head.sha,'PR moved during validation');
  assert.equal(git('diff','--name-status',base+'...'+p.head.sha),'A\t'+file,'Unexpected PR changes');
  assert(git('ls-tree',p.head.sha,'--',file).startsWith('100644 blob '),'Not a regular editorial file');
  const raw=git('show',p.head.sha+':'+file);
  checkRecord(JSON.parse(raw),file,day,existing);
  fs.writeFileSync(file,raw+'\n',{flag:'wx'});
  output({ready:true,pr:p.number,sha:p.head.sha,base,date:day,file});
  console.log('Ready editorial PR #'+p.number+' for '+day);
}else if(process.argv[2]==='merge'){
  const {PR,HEAD_SHA,BASE_SHA,DAY}=process.env;
  assert(/^\d+$/.test(PR)&&/^[a-f0-9]{40}$/.test(HEAD_SHA)&&/^[a-f0-9]{40}$/.test(BASE_SHA)&&DAY===day,'Invalid or expired publication selection');
  const p=choose([api('pulls/'+PR)],day);
  assert.equal(p.head.sha,HEAD_SHA,'PR changed after validation');
  checkFile(api('pulls/'+PR+'/files?per_page=100'),day);
  requireCi(p);
  assert.equal(api('branches/main').commit.sha,BASE_SHA,'main changed after validation; rerun before merging');
  run('gh',['pr','merge',PR,'--repo',repo,'--squash','--match-head-commit',HEAD_SHA,'--subject','content(growth): queued publication '+DAY]);
  const merged=api('pulls/'+PR);
  assert(merged.merged&&/^[a-f0-9]{40}$/.test(merged.merge_commit_sha),'PR not merged');
  output({merged:merged.merge_commit_sha});
  console.log('Merged editorial PR #'+PR+'; live verification required');
}else throw Error('Use prepare, merge or --self-test');
