import test from 'node:test';
import assert from 'node:assert/strict';
import {analyticsId,analyticsPath,parseAnalyticsChoice} from '../src/lib/analytics.ts';
import { recordRetentionEvent } from '../src/lib/retention-events.ts';
import { trainingHref, trainingLoginHref, trainingOrigin } from '../src/lib/quiz/training-link.ts';
test('medição usa o ID solicitado e remove parâmetros, fragmentos e identificadores privados',()=>{
 assert.equal(analyticsId,'G-PMGG1W3N6N');
 for(const page of ['/','/premium','/login','/cadastro','/dashboard','/privacidade'])assert.equal(analyticsPath(page+'?email=private@example.invalid&code=secret#access_token=hidden'),page);
 assert.equal(analyticsPath('/historico/practice/private-id?key=secret'),'/historico/atividade');
 assert.equal(analyticsPath('/simulados/private-id'),'/simulados/atividade');
 assert.equal(analyticsPath('/auth/google/callback?code=secret'),'/auth');
 assert.equal(analyticsPath('/recuperacao/secret-token'),'/outra-pagina');
 assert.equal(analyticsPath('/private@example.invalid'),'/outra-pagina');
});
test('consentimento exige escolha válida, versão atual e prazo; ausência ou erro nunca autoriza',()=>{
 const now=Date.parse('2026-10-22T15:00:00Z');
 for(const choice of ['accepted','rejected'])assert.equal(parseAnalyticsChoice(JSON.stringify({version:1,choice,at:now}),now),choice);
 for(const value of [null,'','invalid','null','[]','{}',JSON.stringify({version:1,choice:true,at:now}),JSON.stringify({version:2,choice:'accepted',at:now}),JSON.stringify({version:1,choice:'accepted',at:now+1}),JSON.stringify({version:1,choice:'accepted',at:now-180*86400000})])assert.equal(parseAnalyticsChoice(value,now),null);
});

test('medição de retorno só envia o evento com consentimento, sem identificadores no corpo', t => {
 const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
 let choice = null;
 Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => choice } });
 t.after(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
 });
 const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
 for (const value of [null, { version: 1, at: Date.now(), choice: 'rejected' }, { version: 1, at: 0, choice: 'accepted' }]) {
  choice = JSON.stringify(value);
  recordRetentionEvent('return_email');
 }
 assert.equal(fetch.mock.callCount(), 0);
 choice = JSON.stringify({ version: 1, at: Date.now(), choice: 'accepted' });
 recordRetentionEvent('return_email');
 const [url, request] = fetch.mock.calls[0].arguments;
 assert.equal(url, '/api/study/retention-event');
 assert.deepEqual(JSON.parse(request.body), { event: 'return_email' });
});

test('retorno por lembrete preserva só as origens conhecidas no treino e no login', () => {
 for (const source of ['email', 'push']) {
  assert.equal(trainingHref(trainingOrigin(source)), `/questoes?treino=1&origem=${source}`);
  assert.equal(trainingLoginHref(trainingOrigin(source)), `/login?continuar=treino&origem=${source}`);
 }
 assert.equal(trainingHref(trainingOrigin('https://external.example')), '/questoes?treino=1');
 assert.equal(trainingLoginHref(trainingOrigin(['email', 'push'])), '/login?continuar=treino');
});
