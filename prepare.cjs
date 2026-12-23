const fs=require('fs'),src=process.env.HOME+'/卡包怪物/',sharp=require('sharp'),lucide=require('lucide')
const read=(f,k)=>JSON.parse(fs.readFileSync(src+'data/'+f+'.json'))[k]
const cards=read('cards','cards'),all=[cards,read('collectors','collectors'),read('stickers','stickers'),read('holo_traits','traits'),read('events_and_modifiers','runModifiers')]
const icons={}
for(let name of 'Volume2 VolumeX Settings BookOpen Swords Backpack GalleryVerticalEnd Trophy Medal Sparkles Dices House Gamepad2 Crown CircleHelp X Shuffle Heart Coins Store RotateCw Play Pause FastForward SkipForward Check Plus ArrowUpFromLine CalendarDays ShoppingBag HandHeart Zap Star Bolt Shield ShieldCheck Moon Layers LayoutGrid ListFilter ChevronDown ChevronLeft ChevronRight TriangleAlert Lock LockOpen Ticket Candy Boxes Package Trash2 CircleDollarSign CircleCheck CirclePlay BookMarked ScrollText WandSparkles Scissors Eye Flame Ghost Target Hand Lightbulb UserRound Cat Dice6 Rocket ScanLine Wallet IdCard Copy Undo2 Crosshair Skull Snowflake Magnet BatteryCharging HeartPulse BadgeCheck Sparkle Sun RefreshCw Share2 Download Timer Vibrate CircleUserRound Gem Search Info History ChartNoAxesColumnIncreasing Minus Maximize2 ArrowLeftRight PartyPopper'.split(' ')){
 if(!lucide[name]){console.log(name);continue}
 icons[name]=lucide[name].map(([t,p])=>'<'+t+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
fs.writeFileSync('public/db.js','const [cards,heroes,stickers,traits,mods,icons]='+JSON.stringify([...all,icons])+';')
;(async()=>{for(let c of cards)await sharp(src+c.artPath).resize(540).webp({quality:85}).toFile('public/art/'+c.id+'.webp')})()
