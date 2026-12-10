import test from 'node:test';
import assert from 'node:assert/strict';
import {applySaleWorkflow,assertContentAction} from '../order-workflow.js';

test('only the assigned Sale can save the first tracking code without advancing the order',()=>{
 const sale={id:'s',role:'sale'}, events=[];
 for(const stage of [2,4,8]){
  const order={ownerId:'s',stage};
  const save=(user,tracking)=>applySaleWorkflow(order,user,'enter-tracking',{tracking},(...args)=>events.push(args));
  assert.throws(()=>save({...sale,id:'other'},'A'));
  assert.throws(()=>save({...sale,role:'factory'},'A'));
  assert.throws(()=>save(sale,'   '));
  assertContentAction(order,sale,'enter-tracking',{});
  save(sale,' TRACK ');
  assert.equal(order.tracking,'TRACK');assert.equal(order.stage,stage);
  assert.throws(()=>save(sale,'CHANGED'));
  if(stage===8)assert.throws(()=>applySaleWorkflow(order,sale,'inspection',{tracking:'CHANGED',checked:true,carrier:'DHL'},()=>{}),/Mã vận đơn đã lưu/);
 }
 assert.equal(events.length,3);
});
