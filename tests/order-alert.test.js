import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrderAlert} from '../src/order-alert.js';

test('persistent alarm loops, does not overlap, and stops on acknowledgement',()=>{
 const sources=[];
 const context={sampleRate:8000,createGain:()=>({gain:{value:0},connect(){},disconnect(){}}),createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)}),createBufferSource:()=>{const source={connect(){},start(){this.started=true},stop(){this.stopped=true},disconnect(){}};sources.push(source);return source;},close(){this.closed=true}};
 const alarm=createOrderAlert(context);
 alarm.start();alarm.start();
 assert.equal(sources.length,1);
 assert.equal(sources[0].loop,true);
 alarm.stop();assert.equal(sources[0].stopped,true);
 alarm.start();assert.equal(sources.length,2);
 alarm.dispose();assert.equal(sources[1].stopped,true);assert.equal(context.closed,true);
});
