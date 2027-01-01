// हर सामान की असली फ़ोटो। पहले उसी पैकेट की (pics/p), नहीं तो उसी किस्म की नमूना फ़ोटो (pics/k)।
// दुकानदार की चढ़ाई फ़ोटो इन दोनों से पहले दिखती है। नियम: data/pics.txt, पूरी सूची: public/pics.json
import fs from 'node:fs'
import { dress } from '../public/look.js'
const at = f => new URL('../' + f, import.meta.url), key = n => n.toLowerCase().replace(/\s+/g, ' ').trim()
const bare = n => key(n).replace(/\b\d+(\.\d+)?\s?(kg|g|gm|ml|l|ltr|pcs|pc|m|pack)\b|\brs\.? ?\d+( pack)?\b|\b(pouch|pack|packet)\b/g, ' ').replace(/\s+/g, ' ').trim()
const ALL = new Map(Object.entries(JSON.parse(fs.readFileSync(at('public/pics.json'), 'utf8')))), BARE = new Map()
for (const [n, v] of ALL) if (v.startsWith('pics/p/') && !BARE.has(bare(n))) BARE.set(bare(n), v)
const KIND = { baby: 'babycream', pads: 'pad', mosq: 'mosquito', clean: 'floorclean', dish: 'dishgel', wash: 'powder', teeth: 'toothpaste', hair: 'shampoo', soap: 'soap', skin: 'bodycream', oil: 'oil', ghee: 'ghee', pickle: 'pickle', sauce: 'ketchup', tea: 'chai', coffee: 'coffee', sweet0: 'sugar', health: 'choco', honey: 'honey', noodle: 'noodles', soup: 'soup', salt: 'salt', water: 'water', cold: 'cola', choc: 'choc', bisc: 'biscuit', namkeen: 'namkeen', dairy: 'milk', mix: 'gulabjamun', cereal: 'muesli', nuts: 'almond', atta: 'atta', rice: 'basmati', dal: 'toor', masala: 'masala', pooja: 'incense', power: 'bulb', paper: 'napkin', desk: 'notebook', med: 'pills', veg: 'aloo' }
const CAT = { 'अनाज': 'atta', 'चाय-चीनी': 'chai', 'तेल-मसाला': 'masala', 'नाश्ता': 'biscuit', 'साबुन': 'soap', 'और सामान': 'candle' }
const RULES = fs.readFileSync(at('data/pics.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
  const i = l.indexOf(':'); let kind = '', q = l.slice(i + 1).replace(/^ /, ''); q = q.replace(/\$?&(wash|powder|skin|lal|kagaz|zz)$|\$?&\((.*)\)$/, (m, a, b) => { kind = a || b; return '' })
  return { k: l.slice(0, i).split('>').pop(), re: new RegExp('(?:^| )(?:' + q + ')', 'i'), kind, same: ['wash', 'skin'].includes(kind), also: kind && new RegExp(kind, 'i') }
})
const ALIAS = { cerealbowl: 'kheer', kashmirichilli: 'kashmiri', gudpaste: 'paste', vaporub: 'bodycream', lipbalm: 'jelly', babyoil: 'oil', schezwan: 'redchutney' }, HAVE = new Set(fs.readdirSync(at('public/pics/k')).map(f => f.replace('.webp', '')))
const general = (n, cat) => {
  const p = dress({ name: n, en: n, icon: 'box', color: '#6d7fa8' }), s = ' ' + n.toLowerCase(), r = RULES.find(r => r.re.test(s) && (!r.kind || (r.same ? p.kind === r.kind : r.also.test(s)))), k = r && (ALIAS[r.k] || r.k)
  return 'pics/k/' + [k, KIND[p.kind], CAT[cat], 'atta'].find(x => HAVE.has(x)) + '.webp'
}
// हिंदी में लिखा नाम, जिसका अंग्रेज़ी नाम नहीं है: पहले सूची का वही सामान (दो शब्द मिलें, और पैकेट की फ़ोटो हो तो ब्रांड भी), फिर नाम में लिखी किस्म। ऐप में भी यही नियम हैं।
const HI = `नूडल|मैगी|यिप्पी=noodles;केचप|सॉस=ketchup;अचार=pickle;जैम=jelly;शहद=honey;बिस्कुट|पारले|पार्ले|कुकी=biscuit;रस्क|टोस्ट=rusk;ब्रेड=bread;केक=cake;चिप्स=chips;भुजिया|नमकीन|सेव(?!ई)|कुरकुरे=namkeen;चॉकलेट=choc;टॉफी|कैंडी=toffee;मक्खन|बटर=butter;पनीर=paneer;दही=curd;लस्सी|छाछ=lassi;दूध=milk;सरसों तेल|सरसों का तेल=mustardoil;घी=ghee;वनस्पति=vanaspati;हेयर|शैम्पू|शैंपू=shampoo;तेल=oil;ग्रीन टी=greentea;चाय=chai;कॉफ़ी|कॉफी|नेसकैफे|नेस्कैफे=coffee;हॉर्लिक्स|बॉर्नविटा|बूस्ट=choco;चीनी|शक्कर=sugar;गुड़=gud;सेंधा=sendha;काला नमक=kalanamak;नमक=salt;हल्दी=haldi;मिर्च पाउडर|लाल मिर्च=mirchpowder;काली मिर्च=kalimirch;मिर्च=mirch;धनिया पाउडर=dhaniapowder;धनिया=dhania;जीरा=jeera;गरम मसाला=garam;मसाला=masala;अजवाइन=ajwain;इलायची=elaichi;लौंग=laung;सौंफ=saunf;मेथी=methi;राई=rai;इमली=imli;चना दाल=toor;काबुली|छोले=kabuli;चना=chana;राजमा=rajma;मूंग|मूँग=moong;मसूर=masoor;उड़द=urad;अरहर|तूर|दाल=toor;लोबिया=lobia;मटर=matar;सोया=soya;बासमती=basmati;चावल=kolam;पोहा=poha;मुरमुरा=murmura;साबूदाना=sabudana;बेसन=besan;मैदा=maida;सूजी|रवा=suji;दलिया=dalia;बाजरा=bajra;ज्वार=jowar;रागी=ragi;गेहूँ|गेहूं=gehu;आटा=atta;पापड़=papad;सेवई=sevai;पास्ता=pasta;मैकरोनी=macaroni;काजू=cashew;बादाम=almond;किशमिश=raisin;पिस्ता=pista;अखरोट=walnut;मखाना=makhana;मूंगफली|मूँगफली=peanut;नारियल=nariyal;अंडा|अंडे=egg;आलू=aloo;प्याज=pyaz;टमाटर=tamatar;पानी|बिसलेरी=waterb;जूस=juice;कोला|पेप्सी|स्प्राइट|थम्स=cola;आइसक्रीम=icecream;टूथब्रश|ब्रश=toothbrush;टूथ|पेस्ट|कोलगेट|मंजन=toothpaste;हैंडवॉश|हैंड वॉश=handwash;फेस वॉश=facewash;बर्तन|विम=dbar;सर्फ|डिटर्जेंट|टाइड|एरियल|निरमा|घड़ी|पाउडर=powder;हार्पिक=toiletclean;फिनाइल|लाइज़ोल=floorclean;साबुन|लाइफबॉय|डेटॉल|लक्स=soap;क्रीम=bodycream;पैड=pad;डायपर=diaper;रेज़र|ब्लेड=razor;माचिस=match;अगरबत्ती|धूप=incense;कपूर=camphor;मोमबत्ती=candle;झाड़ू=jhadu;पोछा=mop;बाल्टी=bucket;बल्ब=bulb;बैटरी|सेल=battery;पेन=pens;पेंसिल=pencil;कॉपी|रजिस्टर=notebook;टिशू|नैपकिन=napkin;मच्छर|कॉइल|ऑल आउट|गुड नाइट=mosquito;बाम=bodycream`.split(';').map(l => { const [a, k] = l.split('='); return [new RegExp(a), k] })
const words = n => key(n).split(/[^\u0900-\u097fa-z]+/).filter(w => w.length > 2 && !/^(ग्राम|किलो|लीटर|मिली|पैकेट)$/.test(w)), LIST = [...ALL].filter(([n]) => /[\u0900-\u097f]/.test(n)).map(([n, v]) => [words(n), v])
const hindi = n => {
  const W = words(n); let b = '', bs = 1; for (const [c, v] of LIST) { const k = c.filter(w => W.includes(w)).length; if (k > bs && (v.startsWith('pics/k/') || W.includes(c[0]))) { bs = k; b = v } } if (b) return b
  const h = HI.find(x => x[0].test(key(n)) && HAVE.has(x[1])); return h ? `pics/k/${h[1]}.webp` : ''
}
const MEMO = new Map()
export function picOf(name, en, cat) {
  const m = name + '|' + en + '|' + cat; let v = MEMO.get(m); if (v) return v
  v = ALL.get(key(name)) || ALL.get(key(en || '')) || BARE.get(bare(name)) || (en && BARE.get(bare(en))) || (!en && /[\u0900-\u097f]/.test(name) && hindi(name)) || general(en || name, cat)
  if (MEMO.size > 20000) MEMO.clear(); MEMO.set(m, v); return v
}
