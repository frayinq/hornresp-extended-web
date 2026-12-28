// Canonical graph presentation contract. Consumers and audit tests import this file.
// Display only: never round, clamp or normalize computed or measured samples.
export const GRAPH_STANDARD = Object.freeze({
  version: 7,
  plot: Object.freeze({frequencyScale:'log',defaultMinHz:10,defaultMaxHz:2000,sub10StepHz:0.5,cursorDecimals:0,leftGutterPx:52,dualRightGutterPx:46,legend:'theme checkbox · colored name · fixed-width value',visibilityAffectsAxis:false,resting:'graph semantic policy; visible measured/calculated band only',wrappedPhaseMean:'circular',cursor:'primary visible trace with named fallback',axisEdit:'double click / context menu',rewCursor:'muted dashed guide + trace dots + header + legend; no floating tooltip',sharedXReset:'explicit',localYReset:'graph only'}),
  verticalTicks: Object.freeze({positions:[0,.25,.5,.75,1],preferredSteps:[1,2,2.5,5,10],centeredSigned:'zero at midpoint',labels:'clean step multiples, consistent 4–5 target intervals; main SPL 5 dB',manual:'clean internal ticks; explicit user bounds preserved',anchors:'automatic and wheel zero/center locked'}),
  wheel: Object.freeze({preferred:[1,1.25,1.5,2,2.5,3,4,5,6,8],ordinaryX:'upper endpoint',shiftX:'lower endpoint',history:'exact previous bounds',trackpadThresholdPx:40,historyLimit:128}),
  availability: Object.freeze({velocity:'Disable exact zero-only stations only when another trace in the same record has nonzero velocity; keep name and explanation; no near-zero tolerance'}),
  markers: Object.freeze({solid:'filled',dashed:'hollow',dotted:'hollow',referenceLimit:'none',flatData:'same as trace stroke',radiusPx:3.3}),
  graphs: Object.freeze({
    power:{idle:'max',primary:['spl'],axisAnchor:'free',purpose:'Peak response level within displayed band'},
    excursion:{idle:'max',primary:['driver'],purpose:'Maximum excursion within the displayed band; compare with Xmax'},
    impedance:{idle:'min',primary:['impedance'],purpose:'Minimum electrical load magnitude'},
    velocity:{idle:'max',primary:['throat','port1-inlet','port1-in','port-1-inlet','mouth'],fallback:['port.?1.*inlet','inlet|throat'],purpose:'Maximum particle velocity in displayed band; compression and chuffing risk'},
    'apparent-driver-power':{idle:'max',primary:['driver-watts','nominal-watts'],purpose:'Maximum nominal and actual driver watts; individual peak frequencies'},
    'driver-power':{idle:'max',primary:['electrical-watts','acoustic-watts','efficiency'],purpose:'Maximum individual electrical/acoustic power and efficiency; not necessarily at the same frequency'},
    phase:{idle:'average',primary:['acoustic-phase'],purpose:'Circular average for wrapped phase, log-weighted mean for unwrapped phase; undefined if circular mean cancels'},
    'acoustic-impedance':{idle:'absmax',primary:[],fallback:['resistance$','resistance'],purpose:'Largest absolute value of each component, retaining its sign'},
    'group-delay':{idle:'max',primary:['acoustic-group-delay'],purpose:'Maximum signed group delay in the displayed band'},
    'maximum-spl':{idle:'max',primary:['maximum-spl','maximum-spl-room','maximum-spl-xmax','maximum-spl-pmax'],axisAnchor:'free',purpose:'Peak available SPL within displayed band; not a minimum output guarantee'},
    'rew-overlay':{idle:'average',primary:['hr-rew-a','hr-rew-b'],purpose:'Log-frequency weighted mean of A and B across each visible measured span'},
    'rew-transfer':{idle:'average',primary:['hr-rew-t','hr-rew-raw'],purpose:'Log-frequency weighted mean of gain across the displayed band'}
  }),
  quantities: Object.freeze({
    'dB':{decimals:1,positiveSign:false,anchor:'free',floor:0,idle:'median'},
    'relative-dB':{decimals:2,positiveSign:true,anchor:'center',floor:0,idle:'average'},
    'Ω':{decimals:2,positiveSign:false,anchor:'zero',floor:0,idle:'min'},
    'mm':{decimals:2,positiveSign:false,anchor:'zero',floor:0,idle:'max'},
    'm/s':{decimals:2,positiveSign:false,anchor:'zero',floor:0,idle:'max'},
    'W':{decimals:3,positiveSign:false,anchor:'zero',floor:0.001},
    '%':{decimals:3,positiveSign:false,anchor:'zero',floor:0.001},
    '°':{decimals:1,positiveSign:true,anchor:'center',floor:0,bounds:{min:-180,max:180}},
    'deg':{decimals:1,positiveSign:true,anchor:'center',floor:0},
    'ms':{decimals:2,positiveSign:true,anchor:'center',floor:0},
    'Pa·s/m³':{decimals:2,positiveSign:true,anchor:'center',floor:0}
  }),
  precision:Object.freeze({min:0,max:6,adaptiveMax:12,engineeringSignificantDigits:3,zoomDivisor:100,missing:'—',zero:'0',notation:'engineering or decimal',trailingZeros:'omit',floor:'normal threshold, reduced on fine vertical zoom; never change data'})
});
export const graphQuantity=(panel,unit)=>panel==='rew-transfer'&&unit==='dB'?'relative-dB':unit;
export const quantityRule=(panel,unit)=>GRAPH_STANDARD.quantities[graphQuantity(panel,unit)]??{decimals:3,positiveSign:false,anchor:'free',floor:0,idle:'average'};
export const graphRule=(panel,unit)=>GRAPH_STANDARD.graphs[panel]??{idle:quantityRule(panel,unit).idle??'average',primary:[],purpose:'Log-frequency weighted average; never invent a reference frequency'};
export const graphAxisAnchor=(panel,unit)=>graphRule(panel,unit).axisAnchor??quantityRule(panel,unit).anchor;
export function clampGraphAxis(panel,unit,min,max){const b=quantityRule(panel,unit).bounds;if(b){min=Math.max(b.min,Math.min(b.max,min));max=Math.max(b.min,Math.min(b.max,max));}return Number.isFinite(min)&&Number.isFinite(max)&&min<max?{min,max}:null;}

export function normalizePrecision(raw={}){
 const global={},graphs={};
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=GRAPH_STANDARD.precision.max;
 for(const [key,value] of Object.entries(raw?.global??{}))if(Object.hasOwn(GRAPH_STANDARD.quantities,key)&&valid(value))global[key]=value;
 for(const [panel,values] of Object.entries(raw?.graphs??{}))if(panel.length<80&&values&&typeof values==='object'){const g={};for(const [key,value] of Object.entries(values))if(Object.hasOwn(GRAPH_STANDARD.quantities,key)&&valid(value))g[key]=value;if(Object.keys(g).length)graphs[panel]=g;}
 return {global,graphs,...(raw?.inputDecimals==='auto'||valid(raw?.inputDecimals)?{inputDecimals:raw.inputDecimals}:{})};
}
export const graphPrecision=(settings,panel,unit)=>settings?.graphs?.[panel]?.[graphQuantity(panel,unit)]??settings?.global?.[graphQuantity(panel,unit)]??quantityRule(panel,unit).decimals;

// Marker identity derives from visual stroke and semantic role, never slope.
export function traceMarkerKind({dash='',role='response',dashed=false,dotted=false}={}){
 if(role==='reference-limit'||role==='guide'||role==='reference')return GRAPH_STANDARD.markers.referenceLimit;
 return dash||dashed||dotted?GRAPH_STANDARD.markers.dashed:GRAPH_STANDARD.markers.solid;
}

export function anchoredAxisBounds(panel,unit,min,max){
 const axis=clampGraphAxis(panel,unit,min,max);if(!axis)return null;
 const anchor=graphAxisAnchor(panel,unit);
 if(anchor==='zero')return {min:0,max:axis.max>0?axis.max:1};
 if(anchor==='center'){const extent=Math.max(Math.abs(axis.min),Math.abs(axis.max),1e-12);return clampGraphAxis(panel,unit,-extent,extent);}
 return axis;
}
