import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import Module,{createRequire} from 'node:module';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseAccountCommand,parseAccountProfile} from '../src/lib/account/contract.ts';
import {parseSubscriptionAccess} from '../src/lib/subscriptions/contract.ts';
import {trainingHref,trainingOrigin} from '../src/lib/quiz/training-link.ts';

// Render the actual page and client component, replacing only server services and CSS.
function loadTsx(relative,dependencies={}) {
 const filename=fileURLToPath(new URL(relative,import.meta.url));
 const require=createRequire(filename),mod=new Module(filename);
 mod.filename=filename;
 mod.require=name=>Object.hasOwn(dependencies,name)?dependencies[name]:name.endsWith('.css')?new Proxy({},{get:(_,key)=>key==='__esModule'?false:String(key)}):require(name);
 mod._compile(ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);
 return mod.exports.default;
}
const AccountPanel=loadTsx('../src/app/login/account-profile.tsx',{
 '@/lib/account/contract':{parseAccountCommand,parseAccountProfile},
 'next/navigation':{useRouter:()=>({refresh(){}})},
});
const LoginForm=loadTsx('../src/app/login/login-form.tsx',{'@/lib/account/settings-device':{clearPreferences:()=>{}},'../google-auth-button':{__esModule:true,default:()=>null}});
const verified={id:'verified-owner',email_confirmed_at:'2026-10-01T12:00:00Z'};
function loadPage(user, failure=false) {
 return loadTsx('../src/app/login/page.tsx',{
  '@/lib/auth/user':{getVerifiedUser:async()=>{if(failure)throw Error('private-auth-error');return user;}},
  '@/lib/quiz/training-link':{trainingHref,trainingOrigin},
  'next/navigation':{redirect:path=>{throw Error(path);}},
  './login-form':{__esModule:true,default:LoginForm},
 });
}
const params=(query={})=>({searchParams:Promise.resolve(query)});

test('conta confirmada abre Estudos como página principal',async()=>{
 await assert.rejects(loadPage(verified)(params()),{message:'/dashboard'});
});
test('conta confirmada retoma o treino antes de abrir Configurações',async()=>{
 await assert.rejects(loadPage(verified)(params({continuar:'treino',origem:'push'})),{message:'/questoes?treino=1&origem=push'});
});
test('visitante e conta sem confirmação continuam vendo o formulário de entrada',async()=>{
 for(const user of [null,{...verified,email_confirmed_at:null}]){
  const html=renderToStaticMarkup(await loadPage(user)(params()));
  assert.match(html,/id="login-email"/);
  assert.doesNotMatch(html,/data-account-profile|Conhecer o Premium/);
 }
});
test('falha de autenticação mantém recuperação da tela',async()=>{
 const html=renderToStaticMarkup(await loadPage(null,true)(params()));
 assert.match(html,/Tentar novamente/);
 assert.doesNotMatch(html,/private-auth-error/);
});
test('editor compartilhado oferece mudança de nome, foto e e-mail',()=>{
 const html=renderToStaticMarkup(createElement(AccountPanel,{email:'aluno@example.test',profile:{nickname:'Marina Santos',avatarVersion:null,theme:'light',reduceMotion:false},onProfileChange:()=>{}}));
 for(const text of ['Marina Santos','Editar perfil','Alterar foto','Nome de exibição','Novo e-mail','Enviar confirmação'])assert.ok(html.includes(text));
 assert.doesNotMatch(html,/Minha conta/);
});
