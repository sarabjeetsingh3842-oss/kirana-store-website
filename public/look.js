// सिर्फ़ नाम और भाव वाली लिस्ट से आए सामान को नाम से पहचानना: किस किस्म का है, कैसा पैक है, कौन-सा रंग।
// और खोज: "आटा", "aata" या "atta", किसी भी भाषा में लिखें, वही सामान मिले।

// किस्म: [कुंजी, हिंदी, English, पहचान, पैक, रंग]। पहली मिलने वाली किस्म लगती है, इसलिए क्रम ज़रूरी है।
const KINDS = [
  ['baby', 'बच्चों का', 'Baby care', /diaper|pampers|mamypoko|huggies|cerelac|lactogen|nan pro|\bbaby|pediasure|littles/, 'pack', '#3aa5c9'],
  ['pads', 'पैड', 'Sanitary pads', /stayfree|whisper|sofy|\bpads\b|sanitary/, 'pack', '#c2408f'],
  ['mosq', 'मच्छर-कीड़े', 'Insect killers', /mortein|\bhit\b|good knight|all out|maxo|baygon|mosquito|machhar|insect|odomos|rat |chalk/, 'spray', '#b3261e'],
  ['clean', 'सफ़ाई', 'House cleaning', /harpic|lizol|domex|colin|phenyl|toilet cleaner|floor cleaner|cleaner|odonil|drain|scotch.?brite|scrub(?!.*face)|sponge|jhadu|pocha|\bmop\b|broom|wiper|garbage|kooda|gala |brush(?=.*(toilet|kapde|bottle))|naphth|bartan/, 'bottle', '#1f6fc2'],
  ['dish', 'बर्तन साबुन', 'Dishwash', /\bvim\b|\bexo\b|pril|dishwash/, 'bar', '#2f8f2f'],
  ['wash', 'कपड़े धोने का', 'Laundry', /surf|\btide\b|ariel|\brin\b|ghadi|wheel|detergent|washing|ezee|comfort|vanish|henko|nirma|fabric|\bujala\b|neel\b|matic/, 'pouch', '#1557c0'],
  ['teeth', 'दाँत', 'Oral care', /toothpaste|toothbrush|colgate|pepsodent|closeup|sensodyne|dant |manjan|meswak|babool|mouthwash|listerine|oral.?b/, 'tube', '#d0202a'],
  ['hair', 'बाल', 'Hair care', /shampoo|hair|parachute|conditioner|clinic plus|sunsilk|head and shoulders|mehndi|keo karpin|navratna|amla oil|almond drops|pantene|loreal/, 'tall', '#5a3a9c'],
  ['soap', 'नहाने का साबुन', 'Bath soap', /soap|handwash|hand wash|body wash|sabun|\blux\b|lifebuoy|dove|cinthol|medimix|pears|santoor|sanitizer/, 'soap', '#d8568c'],
  ['skin', 'क्रीम और चेहरा', 'Skin and face', /cream(?=.*(ml|g)\b)(?=.*(cold|face|skin|boro|fair|vanish|nivea|ponds|glow|anti|shav))|face|lotion|nivea|ponds|glow|boroplus|boroline|talc|fairness|lip |vaseline|garnier|lakme|fiama|nycil|deo|perfume|axe\b|old spice|park avenue|fogg|rexona|gillette|shav|razor|blade|himalaya(?!.*(liv|septilin|koflet))/, 'tube', '#d98a9f'],
  ['oil', 'खाने का तेल', 'Cooking oil', /(mustard|sunflower|soya ?bean|groundnut|peanut|rice bran|refined|coconut|olive|sesame|til|cooking|saffola.*|khula.*) ?(oil|tel)|\boil\b|\btel\b|vanaspati|dalda|kachi ghani/, 'bottle', '#e3a008'],
  ['ghee', 'घी', 'Ghee', /ghee/, 'jar', '#e0a021'],
  ['pickle', 'अचार और चटनी', 'Pickle and chutney', /pickle|achar|chutney(?! powder)|murabba/, 'jar', '#a8541c'],
  ['sauce', 'सॉस और जैम', 'Sauce and jam', /ketchup|sauce|mayonn|spread|\bjam\b|vinegar|sirka|dressing|nutella|peanut butter|mustard paste/, 'bottle', '#c3231c'],
  ['tea', 'चाय', 'Tea', /\btea\b|chai|lipton|tetley/, 'box', '#b3261e'],
  ['coffee', 'कॉफ़ी', 'Coffee', /coffee|nescafe|\bbru\b|continental/, 'jar', '#5b3216'],
  ['sweet0', 'चीनी और गुड़', 'Sugar and jaggery', /\bsugar(?! free)|cheeni|chini|\bgud\b|jaggery|mishri|\bbura\b|batasha|shakkar/, 'bag', '#c9a063'],
  ['health', 'दूध में डालने का', 'Health drinks', /horlicks(?!.*bisc)|bournvita(?!.*bisc)|boost|complan|protinex|glucon|milkshake powder/, 'jar', '#3b2a80'],
  ['honey', 'शहद', 'Honey', /honey$|honey \d|honey pouch|shahad/, 'jar', '#d98b0b'],
  ['noodle', 'नूडल्स और पास्ता', 'Noodles and pasta', /noodle|maggi(?!.*(masala.?ae|cube|sauce|ketchup|magic|coconut|pazzta))|yippee|pasta|pazzta|macaroni|spaghetti|ramen|vermicelli|sevai|seviyan|wai wai|hakka|top ramen|fusilli|penne/, 'pack', '#f0b400'],
  ['soup', 'सूप', 'Soup', /soup/, 'pack', '#d9480f'],
  ['salt', 'नमक', 'Salt', /\bsalt\b|namak/, 'bag', '#3f7fc4'],
  ['water', 'पानी', 'Water', /\bwater\b|bisleri|kinley|aquafina|himalayan/, 'tall', '#3f9fd6'],
  ['cold', 'ठंडा और जूस', 'Cold drinks and juice', /coca|pepsi|sprite|thums|\bfanta\b|limca|mirinda|7up|mountain dew|\bsoda\b|frooti|maaza|\bslice\b|appy|\breal\b|tropicana|juice|paper boat|tang\b|rasna|roohafza|sharbat\b|squash|red bull|sting|energy drink|drink|lassi|chaas|nimbooz|jaljeera|b natural|cola/, 'can', '#c8102e'],
  ['choc', 'चॉकलेट और टॉफ़ी', 'Chocolate and candy', /chocolate(?!.*(bisc|cookie|cake|milk ?shake|spread|syrup))|dairy milk|kitkat|munch\b(?!.*kurkure)|5 ?star|perk|gems|silk|snickers|milky ?bar|barone|ferrero|candy|toffee|alpenliebe|pulse|mentos|chupa|eclairs|centre|boomer|bubble|hajmola|lollipop|mango bite|melody|kismi|polo\b|fuse|celebrations|bar one|temptation|bournville|galaxy|kaccha|chewing/, 'bar', '#5a2d82'],
  ['bisc', 'बिस्किट और रस्क', 'Biscuits and rusk', /biscuit|cookie|marie|good day|bourbon|oreo|parle|monaco|krackjack|hide and seek|cracker|rusk|toast|nutrichoice|50.?50|tiger|milk bikis|jim ?jam|little hearts|dark fantasy|sunfeast|digestive|nice time|treat|wafer|cake|britannia(?!.*(cheese|butter|milk|paneer|dahi|ghee|lassi|bread))|pie\b|unibic|farmlite|moms magic/, 'pack', '#d98014'],
  ['namkeen', 'नमकीन और चिप्स', 'Namkeen and chips', /namkeen|bhujia|sev\b|mixture|kurkure|lays|chips|bingo|mad angles|balaji|uncle chipps|haldiram|bikaji|bikano|moong dal \d+g|chivda|gathiya|khatta|popcorn|act ii|makhana|matri|papdi|peanut|mungfali|jabsons|pringles|doritos|too yumm|nachos|cornitos/, 'pouch', '#d6361f'],
  ['dairy', 'दूध, मक्खन, पनीर', 'Milk, butter, paneer', /milk|butter|cheese|paneer|dahi|curd|cream|amul|mother dairy|yog|shrikhand|khoa|mawa|everyday/, 'carton', '#2c7fc1'],
  ['mix', 'झटपट खाना', 'Ready to cook', /\bmix\b|\bready|instant|gits|mtr|gulab jamun|dhokla|idli(?! rava)|dosa|upma|hommade|rasgulla|soan|custard|jelly|baking|corn ?flour|yeast|cocoa|papad|kheer|frozen|paste|puree/, 'box', '#c2451e'],
  ['cereal', 'नाश्ते का अनाज', 'Breakfast cereal', /corn ?flakes|oats|muesli|chocos|kellogg|granola|dalia|daliya|poha|murmura/, 'box', '#d2352b'],
  ['nuts', 'मेवा', 'Dry fruits', /badam|almond|kaju|cashew|kishmish|raisin|pista|akhrot|walnut|khajoor|dates|anjeer|dry ?fruit|farmley|seeds|chia|munakka/, 'pouch', '#9a5b2a'],
  ['atta', 'आटा, बेसन, सूजी', 'Atta, besan, suji', /\batta\b|flour|besan|maida|suji|sooji|rava|gehu|wheat|ragi|bajra|jowar|makki|kuttu|singhare|sattu/, 'bag', '#d77b22'],
  ['rice', 'चावल', 'Rice', /rice|chawal|basmati|daawat|india gate|sona masoori/, 'bag', '#1d7a4a'],
  ['dal', 'दाल, चना, राजमा', 'Dal, chana, rajma', /\bdal\b|chana|rajma|lobia|moong|masoor|urad|toor|arhar|matar|soya|sabudana|chhole|kabuli|sama\b/, 'bag', '#c9931a'],
  ['masala', 'मसाले', 'Spices', /masala|mirch|chilli|haldi|turmeric|dhan[iy]+a|coriander|jeera|cumin|hing|elaichi|laung|clove|pepper|kali|ajwain|saunf|methi|rai\b|sarson|imli|tamarind|dalchini|tej|garam|amchur|kesar|everest|mdh|catch|jaiphal|til\b|khus|powder/, 'box', '#b8321a'],
  ['pooja', 'पूजा', 'Pooja', /agarbatti|dhoop|cycle|mangaldeep|kapoor|camphor|pooja|puja|diya|batti|cherry|om shanti|havan|roli|kalava|zed black|hem\b/, 'box', '#c2571a'],
  ['power', 'बल्ब, सेल, माचिस', 'Bulb, cell, matches', /bulb|battery|cell\b|eveready|duracell|philips|led\b|torch|match|machis|lighter|candle|mombatti|tape|wire/, 'box', '#c81e2b'],
  ['paper', 'टिश्यू और फ़ॉइल', 'Tissue and foil', /tissue|napkin|foil|origami|beco|kitchen roll|toilet roll|toilet paper|cling|plate|glass|cup\b|dona/, 'roll', '#3b8f7a'],
  ['desk', 'कॉपी-पेन', 'Copy and pen', /classmate|pen\b|pencil|notebook|copy|eraser|sharpener|fevi|glue|register|kagaz|chart|cello|natraj|apsara/, 'box', '#27509b'],
  ['med', 'दवा और बाम', 'Health and balm', /vicks|\beno\b|balm|dabur|chyawan|digene|crocin|dettol|savlon|band.?aid|moov|iodex|volini|strepsils|isabgol|sat isab|liv|churan|ayur|antiseptic|cotton|sugar free/, 'bottle', '#1b7f5c'],
  ['veg', 'सब्ज़ी', 'Vegetables', /aloo|pyaz|lahsun|adrak|tamatar|nimbu|onion|potato/, 'sack', '#a7773d']
]
// जहाँ नाम में दूसरी किस्म का शब्द भी है, वहाँ यह पहले
const FIRST = [[/(gits|mtr|mothers recipe|chings|patanjali|aashirvaad).*\bmix\b|gulab jamun|rasgulla|soan|petha|corn ?starch/, 'mix'], [/shampoo|conditioner|henna|kesh kanti/, 'hair'], [/tea masala|sambar|rasam|dalchini|cubes|posta|kitchen king/, 'masala'], [/chips|bhujia|kurkure|bakarwadi/, 'namkeen'], [/chikki|choclair|nutties|fruit ?tella|hersheys|kinder|falero|coffee candy/, 'choc'], [/biscuit|bread|\bcake|biscoff|fills|dark fantasy/, 'bisc'], [/ice cream|mithai mate|milkmaid/, 'dairy'], [/idli chawal|sama chawal|boiled/, 'rice'], [/bulb|tubelight/, 'power'], [/corn flakes/, 'cereal'], [/coke|schweppes|bovonto|minute maid|\borsl?\b|rooh|crush/, 'cold'], [/mineral water/, 'water'], [/rose water|aloe vera gel/, 'skin'], [/thermometer|hansaplast/, 'med'], [/fab liquid|white liquid|sunlight/, 'wash'], [/cherry blossom|kiwi|toilet brush|duster|dustpan|balti|ka brush|dastane|\baer\b|gonyle/, 'clean'], [/wrap|towel roll|toothpick|chammach/, 'paper'], [/nariyal (gola|sukha)|sukha nariyal|alsi|beej/, 'nuts']]
const COLOR = { amul: '#c8202f', britannia: '#c21f2f', parle: '#e2a400', haldiram: '#c5161d', bikaji: '#d8262c', sunfeast: '#e0662a', cadbury: '#4b2a86', nestle: '#7b4a2b', maggi: '#f2b705', everest: '#c81e24', mdh: '#b3151b', catch: '#d31f26', patanjali: '#2f8a3a', dabur: '#1f7a3e', himalaya: '#16806a', fortune: '#e2b100', tata: '#1f5fa8', aashirvaad: '#d77b22', colgate: '#d3141d', surf: '#1b4fb0', tide: '#f07a13', ariel: '#1d7d3c', rin: '#1b5fbf', vim: '#4f9c1f', dettol: '#1b7a44', dove: '#2f5fa8', kissan: '#c81f26', knorr: '#1f7a3a', chings: '#c9231e', gits: '#c8541a', mtr: '#b5202a', kelloggs: '#b91d2b', horlicks: '#2e4fa3', boost: '#7a1f2b', bournvita: '#e07b12', nescafe: '#6b2c1b', bru: '#1f6b3c', harpic: '#1d3f9c', lizol: '#f0b400', lays: '#f0b90b', kurkure: '#e8541a', bingo: '#c8201f', sprite: '#14934a', pepsi: '#1c4fa0', coca: '#d3131c', thums: '#1f2f6b', fanta: '#ef7d12', mirinda: '#f08a10', frooti: '#f2a20b', real: '#d62a2f', mother: '#1f6fb5', mothers: '#b0381c', saffola: '#e8a713', dhara: '#e7b112', emami: '#2b8a3a', santoor: '#e37b17', lux: '#c94f8e', lifebuoy: '#c8141c', cinthol: '#1f7a4a', godrej: '#2a7f9c', gillette: '#1d4f91', nivea: '#16307a', parachute: '#1565ae', garnier: '#4f9a2a', wheel: '#1f8a4a', ghadi: '#1f4fa8', eveready: '#c81e2b', duracell: '#9a5a1f', philips: '#1c5fb5', stayfree: '#c8327f', whisper: '#2f6fb5', pampers: '#179a9a', mortein: '#c8141c', hit: '#1f1f1f', daawat: '#8a1f2b', india: '#b3151f', quaker: '#1f4fa0', pulse: '#3f9a2a', alpenliebe: '#d8851b', mentos: '#1f6fc0', wagh: '#b8201f', red: '#c8201f', taj: '#1f3f8a', lipton: '#e2b200', freedom: '#e0a010', sundrop: '#eab308', gala: '#2a6fb0', cycle: '#8a2fa0', mangaldeep: '#c2571a', vicks: '#1a4f9a', eno: '#2f8a5a' }
// यह सामान तैयार 3D फ़ोटो वाला ही है, बस नाम अंग्रेज़ी में या थोड़ा अलग है
const SAME = [
  [/^aashirvaad .*chakki atta/, 'an01'], [/^fortune chakki.*atta/, 'an03'], [/^india gate .*basmati/, 'an05'], [/^daawat .*basmati/, 'an06'], [/^tata sampann (organic )?toor dal/, 'an07'], [/^tata sampann (organic )?moong dal(?! chilka)/, 'an08'], [/^rajdhani besan/, 'an09'], [/^poha khula/, 'an10'], [/^suji.*khul|^sooji.*khul/, 'an11'], [/^maida khula/, 'an12'], [/^kelloggs corn flakes (original|\d)/, 'an13'], [/^quaker (rolled )?oats \d/, 'an14'],
  [/^atta khula|^gehu.*atta/, 'an15'], [/^khula chawal basmati|^chawal basmati/, 'an17'], [/^khula chawal/, 'an16'], [/^arhar toor dal/, 'an18'], [/^moong dal khuli/, 'an19'], [/^chana dal khuli/, 'an20'], [/^urad dal khuli/, 'an21'], [/^masoor dal khuli/, 'an22'], [/^rajma .*khul/, 'an23'], [/^kabuli chana/, 'an24'], [/^kala chana khul/, 'an25'], [/^dalia.*khul/, 'an26'], [/^sabudana khul/, 'an27'],
  [/^(cheeni|sugar) .*khul/, 'ch01'], [/^gud khula/, 'ch02'], [/^red label tea/, 'ch03'], [/^taj mahal tea/, 'ch05'], [/^tata tea gold (\d|rs)/, 'ch06'], [/^tata tea premium/, 'ch07'], [/^wagh bakri premium/, 'ch08'], [/^nescafe classic coffee \d/, 'ch09'], [/^bru instant coffee jar/, 'ch10'], [/^horlicks classic malt jar/, 'ch11'], [/^bournvita .*jar/, 'ch12'], [/^boost (jar|\d)/, 'ch13'], [/^dabur honey (\d)/, 'ch14'], [/^lipton green tea/, 'ch16'], [/^mishri/, 'ch17'],
  [/^tata salt (pink|rock)/, 'ma02'], [/^tata salt/, 'ma01'], [/^saffola gold/, 'ma06'], [/^dalda vanaspati/, 'ma07'], [/^everest garam masala/, 'ma10'], [/^everest turmeric/, 'ma11'], [/^everest .*chilli powder/, 'ma12'], [/^everest coriander/, 'ma13'], [/^mdh chana masala/, 'ma14'], [/^mdh kitchen king/, 'ma15'], [/^kissan fresh tomato ketchup bottle/, 'ma17'], [/^jeera .*khul/, 'ma20'], [/^(rai|sarson) (?!tel).*khul/, 'ma21'], [/^ajwain .*khul/, 'ma22'], [/^dhania sabut/, 'ma23'],
  [/^maggi masala noodles/, 'na01'], [/^sunfeast yippee magic/, 'na03'], [/^parle g biscuit/, 'na04'], [/^britannia good day/, 'na05'], [/^britannia marie gold/, 'na06'], [/^(cadbury )?oreo/, 'na07'], [/^parle hide and seek/, 'na08'], [/^britannia bourbon/, 'na09'], [/^lays chips/, 'na11'], [/^kurkure masala munch/, 'na12'], [/^haldiram bhujia/, 'na13'], [/^haldiram aloo bhujia/, 'na14'], [/^cadbury dairy milk (\d|rs)/, 'na15'], [/^nestle kitkat (\d|rs)/, 'na16'], [/^frooti/, 'na17'], [/^kaju .*khul/, 'na21'], [/^badam khul/, 'na22'], [/^kishmish .*khul/, 'na23'],
  [/^surf excel easy wash (?!liquid)/, 'sa01'], [/^tide plus/, 'sa02'], [/^ariel matic.*powder/, 'sa03'], [/^ghadi .*powder/, 'sa04'], [/^rin detergent bar/, 'sa05'], [/^vim bar/, 'sa06'], [/^vim liquid gel/, 'sa07'], [/^lifebuoy .*soap/, 'sa08'], [/^lux .*soap/, 'sa09'], [/^dettol .*soap/, 'sa10'], [/^dove .*soap/, 'sa11'], [/^colgate strong teeth/, 'sa12'], [/^pepsodent/, 'sa13'], [/^colgate .*toothbrush|^sensodyne toothbrush/, 'sa14'], [/^clinic plus .*shampoo (?!sachet)/, 'sa15'], [/^head and shoulders .*shampoo/, 'sa16'], [/^parachute coconut oil (\d|jar)/, 'sa17'], [/^harpic (citrus|jasmine|lemon|power|\d)/, 'sa18'], [/^lizol/, 'sa19'],
  [/^good knight.*refill/, 'au04'], [/^all out refill/, 'au05'], [/^dettol antiseptic/, 'au07'], [/^vicks vaporub/, 'au08'], [/led bulb/, 'au12'], [/^jhadu/, 'au13'], [/^(kooda|garbage)/, 'au14'], [/^aloo \(|^aloo$/, 'au15'], [/^pyaz/, 'au16']
]
const kindOf = n => { const f = FIRST.find(k => k[0].test(n)); return f ? KINDS.find(k => k[0] === f[1]) : KINDS.find(k => k[3].test(n)) }, PLAIN = /^(|box)$/
const has3 = n => SAME.find(x => x[0].test(n))?.[1]
const shade = (hex, s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; const k = ((h >>> 3) % 5 - 2) * 9; return '#' + [1, 3, 5].map(i => Math.max(20, Math.min(235, parseInt(hex.slice(i, i + 2), 16) + k)).toString(16).padStart(2, '0')).join('') }
/** सर्वर से आए सामान में किस्म, पैक और 3D फ़ोटो जोड़ना। दुकान का चुना हुआ पैक और रंग नहीं बदलता। */
export function dress(p) {
  const n = (p.en || p.name).toLowerCase(), k = kindOf(n), w = n.split(' ')[0]; p.kind = k ? k[0] : ''
  if (!p.img) p.shot = has3(n) || ''
  if (PLAIN.test(p.icon) && (!p.color || /^#(6d7fa8|3a4650)$/i.test(p.color))) {
    let s = p.loose && /khul|loose/.test(n) ? (k?.[0] === 'oil' ? 'bottle' : 'sack') : k?.[4] || 'box'
    if (/pouch|refill/.test(n)) s = 'pouch'; else if (/\bjar\b/.test(n)) s = 'jar'; else if (/\bcarton\b|tetra/.test(n)) s = 'carton'; else if (/\btin\b/.test(n)) s = 'can'; else if (/bottle|liquid/.test(n)) s = s === 'tall' ? s : 'bottle'; else if (/sachet|rs \d+( pack)?$/.test(n) && !['can', 'bar', 'soap', 'tube'].includes(s)) s = 'pack'; else if (/spray|\bdeo\b/.test(n)) s = 'spray'
    else if (/\bbar\b/.test(n) && k?.[0] === 'wash') s = 'bar'; else if (/butter|cheese|paneer/.test(n) && s === 'carton') s = 'soap'; else if (/roll\b/.test(n)) s = 'roll'; else if (/balti|jhadu|juna|broom|brush|wiper|bag\b/.test(n) && s === 'bottle') s = 'box'
    p.icon = s; p.color = shade(COLOR[w] || k?.[5] || '#45607a', n)
  }
  return p
}
const DEV = ['hi', 'mr', 'ne', 'sa', 'mai', 'kok', 'doi', 'brx'], hi = l => DEV.includes(l)
/** इस सूची में कौन-सी किस्में और कौन-से ब्रांड हैं, ज़्यादा वाले पहले */
export function kinds(L, lang) { const c = {}; for (const p of L) if (p.kind) c[p.kind] = (c[p.kind] || 0) + 1; const low = Math.max(3, L.length * .015); return KINDS.filter(k => c[k[0]] >= low).sort((a, b) => c[b[0]] - c[a[0]]).map(k => [k[0], k[hi(lang) ? 1 : 2], c[k[0]]]) }
const TWO = /^(mother dairy|mothers recipe|coca cola|india gate|red label|taj mahal|wagh bakri|good knight|all out|paper boat|old spice|park avenue|head and|del monte|lal qilla|dr oetker|top ramen|wai wai|scotch brite|clinic plus|mysore sandal|thums up|chupa chups|tata sampann|tata tea|surf excel|glow and)/i, NOT = /^(khul|loose|\d|dal|chana|moong|urad|kala|safed|lal|suji|rajma|gehu|dhania|desi|kitchen|toilet|phool|balti|bartan|kagaz|organic|sugar|junior|gud)/i
export const brandOf = p => { const n = p.en || p.name; if (/[ऀ-ॿ]/.test(n) || NOT.test(n)) return ''; const m = n.match(TWO); return m ? m[1] : n.split(' ')[0] }
export function brands(L) { const c = {}; for (const p of L) { const b = brandOf(p); if (b) c[b] = (c[b] || 0) + 1 } return Object.entries(c).filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 40).sort((a, b) => a[0].localeCompare(b[0])) }
export const W2 = (k, lang) => ({ all: ['सब', 'All'], brand: ['ब्रांड', 'Brand'] }[k][hi(lang) ? 0 : 1])

// ---------- खोज ----------
const C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h' }
const V = { 'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'e', 'ओ': 'o', 'औ': 'o', 'ऑ': 'o', 'ऋ': 'ri', 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'a', 'ो': 'o', 'ौ': 'o', 'ॉ': 'o', 'ॅ': 'e', 'ृ': 'ri', 'ं': 'n', 'ँ': 'n', '्': '' }
// भारतीय लिपियों में अक्षर एक ही क्रम में हैं, इसलिए सब पहले देवनागरी, फिर रोमन
function roman(s) {
  s = [...s.normalize('NFC')].map(c => { const n = c.charCodeAt(0); return n >= 0x980 && n < 0xd80 ? String.fromCharCode(0x900 + (n & 0x7f)) : c }).join('').normalize('NFD').replace(/़/g, '')
  return s.replace(/([ा-ौ][क-ह])(?=[क-ह][ा-ौ])/g, '$1्').replace(/[ंँ](?=[पफबभम])/g, 'म्').replace(/[क-ह](?![ा-्])(?=[क-हंँ])/g, '$&a').replace(/./gu, c => C[c] ?? V[c] ?? c)
}
const fold = s => roman(s.toLowerCase()).replace(/['’.]/g, '').replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/c(?!h)|q/g, 'k').replace(/ck/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/x/g, 'ks').replace(/([bcdgjkpt])h/g, (m, a) => a === 'c' ? m : a).replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/a[iy]/g, 'e').replace(/au/g, 'o').replace(/(.)\1+/g, '$1').replace(/(\p{L}{3,})e(?!\p{L})/gu, '$1')
const GROUPS = ['aata atta', 'chawal rice basmati', 'sabun soap', 'tel oil', 'doodh dudh milk', 'cheeni chini shakkar sugar', 'namak salt', 'chai chaay chaipatti tea', 'haldi turmeric', 'mirch mirchi chilli', 'dhaniya dhania coriander', 'jeera zeera cumin', 'dahi curd', 'makkhan butter', 'biskut biscuit cookie marie bourbon', 'achar achaar pickle', 'shahad honey', 'manjan toothpaste', 'jhadu jhaadu broom', 'agarbatti incense dhoop', 'machhar mosquito mortein', 'cell battery', 'copy notebook classmate', 'moongfali mungfali peanut', 'badam almond', 'kaju cashew', 'kishmish raisin', 'thanda colddrink cola sprite pepsi', 'washing detergent', 'nariyal coconut', 'sarson sarso mustard', 'paani pani water', 'toffee candy', 'namkeen bhujia mixture sev', 'aloo potato', 'pyaz onion', 'tamatar tomato', 'gud jaggery', 'sooji suji rava', 'daal dal', 'soyabean soya', 'machis match', 'mombatti candle', 'bartan dishwash vim', 'pad pads', 'tissue napkin', 'saunf fennel', 'hing asafoetida', 'elaichi cardamom', 'laung clove', 'chips lays', 'sevai sevaiyan vermicelli', 'ghee ghi', 'paneer', 'masala masale', 'juice ras', 'coffee kofi'].map(g => [...new Set(g.split(' ').map(fold))])
const near = (a, b) => { // एक अक्षर का फ़र्क माफ़
  const n = a.length, m = b.length; if (Math.abs(n - m) > 1) return false; let i = 0; while (i < n && a[i] === b[i]) i++; const r = (x, y) => a.slice(i + x) === b.slice(i + y); return r(1, 1) || r(1, 0) || r(0, 1)
}
const SPLIT = /[^\p{L}\p{N}]+/u, MAY = new Set(['patti', 'ka', 'ki', 'ke', 'vala', 'vali', 'paket', 'pack', 'vale'].map(fold))
const bag = new WeakMap(), wordsOf = p => { let w = bag.get(p); if (!w) bag.set(p, w = [[...new Set(fold(`${p.name} ${p.en}`).split(SPLIT).filter(Boolean))], fold(KINDS.find(k => k[0] === p.kind)?.slice(1, 3).join(' ') || p.cat).split(SPLIT).filter(x => x.length > 2), fold(p.name)]); return w }
/** खोज। सबसे सही पहले; लिखने में एक अक्षर की गलती भी चलती है। */
export function find(L, q) {
  const Q = fold(q).split(SPLIT).filter(Boolean).map(w => [w, new Set(GROUPS.filter(g => g.includes(w)).flat())]); if (!Q.length) return L
  const run = loose => {
    const R = []
    for (const p of L) {
      const [W, K, N] = wordsOf(p); let s = 0, weak = false
      for (const [w, syn] of Q) {
        let b = 0
        for (const x of W) { const v = x === w ? 10 : syn.has(x) ? 9 : x.startsWith(w) ? (w.length > 2 ? 7 : 4) : w.length > 3 && x.includes(w) ? 3 : loose && w.length > 3 && (near(w, x) || near(w, x.slice(0, w.length))) ? 2 : 0; if (v > b) b = v }
        if (K.some(x => x === w || syn.has(x) || (w.length > 3 && x.startsWith(w)) || [...syn].some(y => y.length > 3 && x.startsWith(y)))) b = b > 5 ? b + 2 : 5
        if (!b && !MAY.has(w)) { s = -1; break }
        if (b && b < 5) weak = true; s += b
      }
      if (s > 0) R.push([s + (N.startsWith(Q[0][0]) ? 1 : 0) - (p.left <= 0 ? 20 : 0), p, weak])
    }
    const sure = R.some(x => !x[2]); return R.filter(x => !sure || !x[2]).sort((a, b) => b[0] - a[0]).map(x => x[1])
  }
  const R = run(false); return R.length ? R : run(true)
}
