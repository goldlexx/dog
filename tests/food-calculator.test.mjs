import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateStayFood,computeFood,parseDecimal} from '../src/utils/food-calculator-core.mjs';
test('decimal input accepts comma, dot and leading separators',()=>{
  assert.equal(parseDecimal('8,5'),8.5);
  assert.equal(parseDecimal('8.5'),8.5);
  assert.equal(parseDecimal(',5'),0.5);
  assert.equal(parseDecimal('.5'),0.5);
});
test('decimal input rejects units, signs and multiple separators',()=>{
  for(const value of ['8 кг','-1','+2','1,2.3','','abc'])assert.ok(Number.isNaN(parseDecimal(value)));
});
test('food formula returns expected RER, MER and portion',()=>{
  assert.deepEqual(computeFood(10,'normal',350),{rer:394,mer:630,grams:180,perMeal:90});
});
test('food formula accepts documented boundaries',()=>{
  assert.ok(computeFood(0.5,'calm',50).grams>0);
  assert.ok(computeFood(90,'active',700).grams>0);
});
test('food formula rejects invalid weight, activity and energy',()=>{
  assert.throws(()=>computeFood(0.49,'normal',350),RangeError);
  assert.throws(()=>computeFood(90.01,'normal',350),RangeError);
  assert.throws(()=>computeFood(10,'unknown',350),RangeError);
  assert.throws(()=>computeFood(10,'normal',49),RangeError);
  assert.throws(()=>computeFood(10,'normal',701),RangeError);
});
test('stay calculator returns total with reserve and per-meal amount',()=>{
  assert.deepEqual(calculateStayFood(180,7,10,2),{base:1260,extra:126,total:1386,perMeal:90});
});
test('stay calculator handles zero reserve and maximum duration',()=>{
  assert.deepEqual(calculateStayFood(1,90,0,4),{base:90,extra:0,total:90,perMeal:0.25});
});
test('stay calculator rejects invalid values',()=>{
  assert.throws(()=>calculateStayFood(0,7,10,2),RangeError);
  assert.throws(()=>calculateStayFood(180,91,10,2),RangeError);
  assert.throws(()=>calculateStayFood(180,7,7,2),RangeError);
  assert.throws(()=>calculateStayFood(180,7,10,0),RangeError);
});

test('stay portions do not round up and exceed the packed amount',()=>{
  const result=calculateStayFood(101,10,0,3);
  assert.equal(result.total,1010);
  assert.ok(Math.abs(result.perMeal*3*10-result.total)<1e-9);
  assert.equal(calculateStayFood(155,7,10,2).perMeal,77.5);
});
test('manual portion and recommended portion yield distinct totals',()=>{
  assert.equal(computeFood(8.5,'normal',360).grams,155);
  assert.equal(calculateStayFood(220,7,10,2).total,1694);
  assert.equal(calculateStayFood(155,7,10,2).total,1194);
});
