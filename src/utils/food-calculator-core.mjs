export const ACTIVITY_FACTORS=Object.freeze({calm:1.2,normal:1.6,active:1.8});
export function parseDecimal(raw){
  const value=String(raw).trim();
  if(!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value))return NaN;
  const parsed=Number(value.replace(',','.'));
  return Number.isFinite(parsed)?parsed:NaN;
}
export function computeFood(weight,activity,kcalPer100g){
  if(!Number.isFinite(weight)||weight<0.5||weight>90)throw new RangeError('Weight must be between 0.5 and 90 kg.');
  if(!Object.prototype.hasOwnProperty.call(ACTIVITY_FACTORS,activity))throw new RangeError('Unknown activity level.');
  if(!Number.isFinite(kcalPer100g)||kcalPer100g<50||kcalPer100g>700)throw new RangeError('Food energy must be between 50 and 700 kcal per 100 g.');
  const rer=70*Math.pow(weight,0.75);
  const mer=rer*ACTIVITY_FACTORS[activity];
  const grams=Math.round((mer/kcalPer100g)*100);
  return {rer:Math.round(rer),mer:Math.round(mer),grams,perMeal:grams/2};
}
export function calculateStayFood(daily,days,reserve,meals){
  if(!Number.isFinite(daily)||daily<1||daily>10000)throw new RangeError('Daily food amount must be between 1 and 10,000 g.');
  if(!Number.isInteger(days)||days<1||days>90)throw new RangeError('Stay duration must be an integer between 1 and 90 days.');
  if(![0,5,10,15,20].includes(reserve))throw new RangeError('Reserve must be 0, 5, 10, 15 or 20 percent.');
  if(![1,2,3,4].includes(meals))throw new RangeError('Meals per day must be between 1 and 4.');
  const base=daily*days;
  const extra=Math.ceil(base*reserve/100);
  const total=Math.ceil(base+extra);
  return {base,extra,total,perMeal:Math.ceil(daily/meals)};
}
