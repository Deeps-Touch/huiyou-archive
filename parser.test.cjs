'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./import.js');
const parse = globalThis.parseArchive;
const msg = {id:'m01',conversation:'g1',kind:'group',sender:'me',time:'2024-05-02T22:30:00Z',text:'好'};
const priv = {kind:'private',conversation:'d1',time:'2024-05-03 10:10:05'};
const rows = [msg, {...priv, sender:'me',id:'m01',text:'在吗？'}, {...priv,sender:'u1',sender_name:'小林',reply_to:'m01',id:'m02',text:'好'}, {...priv,sender:'u1',text:'好'}, {...priv,sender:'u1',text:'好'}];
const doc = parse(JSON.stringify([...rows, ...rows.slice(0,3)]));
assert.equal(doc.messages.length,5);
assert.equal(doc.duplicates,3);
assert.equal(doc.messages[0].time,'2024-05-03 06:30:00');
assert.equal(doc.rooms[1].peer,'u1');
assert.equal(doc.messages[2].replyTo, doc.messages[1].id);
assert.equal(new Set(doc.messages.map(m => m.id)).size,5);
assert.deepEqual(parse(JSON.stringify(doc)).messages,doc.messages);
assert.throws(() => parse(JSON.stringify([msg,{...msg,text:'另一条'}])), /冲突|不同内容/);
assert.throws(() => parse(JSON.stringify({...msg,time:'2025-02-29 12:00:00'})), /时间无效/);
assert.throws(() => parse(JSON.stringify({...msg,sender:'u1'})), /本人账号/);
assert.throws(() => parse('PK\x03\x04\x00'),/可读文本/);
assert.throws(() => parse('foo bar'), /没找到/);
assert.throws(() => parse(JSON.stringify(msg)+'\n{bad json}'), /第 2 行/);

const chat = [
  '消息记录（此消息记录为文本格式，不支持重新导入）',
  '==================================================',
  '消息分组:我的好友',
  '==================================================',
  '消息对象:林同学(22222)',
  '==================================================',
  '2024-05-03 8:00:00 小林(22222)',
  '第一行','', '第二行','',
  '2024-05-03 8:01:01 小鱼(11111)',
  '收到！','',
  '==================================================',
  '消息分组：我的QQ群',
  '==================================================',
  '消息对象：海边小队（88888）',
  '==================================================',
  '2024/5/4 下午 1:07 林同学(22222)',
  '去海边吗？',
  '2024/5/4 下午 1:08 小鱼(11111)',
  '好呀',
  '2024/5/4 下午 1:09 荷叶(33333)',
  '[图片]',
].join('\r\n');
const txt = parse(chat,'11111');
assert.equal(txt.messages.length,5);
assert.equal(txt.messages[0].text,'第一行\n\n第二行');
assert.equal(txt.messages[1].text,'收到！');
assert.equal(txt.messages[2].time,'2024-05-04 13:07:00');
assert.equal(txt.rooms[0].kind,'private');
assert.equal(txt.rooms[0].peer,'22222');
assert.equal(txt.rooms[1].kind,'group');
assert.equal(txt.people.find(p=>p.id==='22222').name,'林同学');
assert.deepEqual(txt.people.find(p=>p.id==='22222').names,['小林','林同学']);
assert.equal(txt.messages[0].senderName,'小林');
assert.deepEqual(parse(JSON.stringify(txt)), txt);
assert.throws(()=>parse(chat,'22223'), /本人账号/);
{
  const fixture = process.argv[2]
    ? fs.readFileSync(process.argv[2], 'utf8').split('~~~jsonl')[1].split('~~~')[0].trim()
    : fs.readFileSync(__dirname + '/sample.jsonl', 'utf8').trim();
  const prompt = parse(fixture + '\n' + fixture,'me');
  assert.equal(prompt.messages.length,14);
  assert.equal(prompt.duplicates,14);
  assert.equal(prompt.messages.filter(m=>m.text==='好').length,2);
  assert.equal(prompt.people.length,4);
  assert.equal(prompt.people.find(p=>p.id==='u1').name,'林同学');
  assert.deepEqual(prompt.people.find(p=>p.id==='u1').names,['小林','林同学']);
  assert.deepEqual(prompt.people.find(p=>p.id==='u2').names,['小林']);
  const restored = parse(JSON.stringify(prompt));
  assert.deepEqual(restored.messages, prompt.messages);
  assert.deepEqual(restored.people, prompt.people);
  assert.deepEqual(restored.rooms, prompt.rooms);
  assert.equal(prompt.messages[1].replyTo,'m01');
  assert.deepEqual(prompt.messages[3].mentions,['u1','me']);
  assert.equal(prompt.rooms.filter(r=>r.kind==='private').length,2);
}
console.log('Parser regression checks passed.');

