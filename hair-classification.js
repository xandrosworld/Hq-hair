// Workbook labels can include the source; order product names must not.
export function hairProductName(value=''){
 const name=value.replace(/\bbaby(?:\s+hair)?\b/gi,'').replace(/\s+/g,' ').trim();
 const aliases={'nano ring':'Nano Ring','nano-ring':'Nano Ring','genius':'Genius Weft','weft hair':'Weft','normal clip-in':'Normal Clip-In','normal tape':'Normal Tape','seamless clip':'Seamless clip in'};
 return aliases[name.toLowerCase()]||name;
}
export function priceHairFields(price){
 return {name:hairProductName(price.product),origin:price.tier==='Baby'?'Baby Hair':'Raw Hair',segment:price.tier==='Basic'?(hairSegment(price.segment)==='Basic'?'Basic':'Super Double Drawn'):price.tier==='Premium'?'Premium':''};
}

// Keep legacy workbook/order labels compatible without rewriting saved orders.
export function hairSegment(value=''){return /^double drawn$/i.test(String(value).trim())?'Basic':value}
