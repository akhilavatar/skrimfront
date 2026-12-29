/**
 * Kheti Duniya — the lessons of the village. The people of the village teach
 * them as you meet them and work your plot; each has three parts (what farmers
 * do, why it helps, and what scientists say where research is mixed) and a
 * 3-question check.
 *
 * These are DRAFTS written in our own words from general public material
 * (ICAR and Krishi Vigyan Kendra guides, the National Mission on Natural
 * Farming, state natural-farming programmes, FAO). The first 24 come from the
 * Mitti game. Because wrong farming advice can hurt a real farmer, a lesson
 * shows on the live site only after an agriculture expert has checked it: the
 * server setting KHETI_LESSONS_CHECKED lists the checked ids
 * (GET /games/kheti/lessons). On test servers (KHETI_LESSONS_SHOW_DRAFTS) all
 * lessons show, marked "draft".
 */

export interface Quiz { q: string; options: [string, string, string]; answer: 0 | 1 | 2 }
export interface Lesson {
  id: string;
  emoji: string;
  title: string;
  /** what farmers do */
  what: string;
  /** why it helps */
  why: string;
  /** where research is mixed: what scientists say */
  science?: string;
  quiz: [Quiz, Quiz, Quiz];
}

export const LEARNING_NOTE = 'For learning only. Ask your local Krishi Vigyan Kendra or an agriculture officer before changing your farm.';

export const LESSONS: Lesson[] = [
  { id: 'watering', emoji: '💧', title: 'Watering wisely',
    what: 'Many farmers water at the root zone in the early morning or evening, and only when the top soil is dry, instead of flooding the whole field every day.',
    why: 'Less water is lost to the hot sun and wind, roots grow deeper, and the well lasts longer through the dry months.',
    quiz: [{ q: 'When is less water lost to the sun?', options: ['Midday', 'Early morning or evening', 'Any time is the same'], answer: 1 },
      { q: 'Where does water help a plant most?', options: ['On the leaves', 'Near the roots', 'On the path'], answer: 1 },
      { q: 'Why save well water?', options: ['It runs out in the dry months', 'It goes bad', 'It is not needed'], answer: 0 }] },
  { id: 'millets', emoji: '🌾', title: 'Millets of the dry lands',
    what: 'In dry areas like the Deccan, farmers have grown jowar (sorghum), bajra (pearl millet) and ragi (finger millet) for a very long time.',
    why: 'Millets need much less water than rice or sugarcane, stand heat well and are rich in fibre and minerals. India marked 2023 as the International Year of Millets.',
    quiz: [{ q: 'Compared with rice, millets usually need…', options: ['More water', 'Less water', 'The same water'], answer: 1 },
      { q: 'Which of these is a millet?', options: ['Ragi', 'Wheat', 'Tur'], answer: 0 },
      { q: 'Millets suit which kind of land best?', options: ['Dry land', 'Flooded fields', 'Only hills'], answer: 0 }] },
  { id: 'pulses', emoji: '🫘', title: 'Pulses feed the soil',
    what: 'Farmers grow pulses like tur (red gram) alone or as rows between cereals, and grow a cereal after a pulse.',
    why: 'Pulses carry bacteria in small knobs on their roots that take nitrogen from the air. Some of it stays in the soil for the next crop.',
    quiz: [{ q: 'Where do pulses keep the helpful bacteria?', options: ['In the leaves', 'In knobs on the roots', 'In the flowers'], answer: 1 },
      { q: 'What do those bacteria take from the air?', options: ['Nitrogen', 'Smoke', 'Water'], answer: 0 },
      { q: 'A good crop after tur is often…', options: ['Tur again', 'A cereal like jowar', 'Nothing'], answer: 1 }] },
  { id: 'rotation', emoji: '🔄', title: 'Crop rotation',
    what: 'Farmers change the crop on a plot from season to season, for example a pulse, then a cereal, rather than the same crop again and again.',
    why: 'Each crop takes different food from the soil, and pests and diseases of one crop find less to eat when it moves. Yields often hold up better.',
    quiz: [{ q: 'Rotation means…', options: ['The same crop every season', 'Changing crops season to season', 'Leaving land bare'], answer: 1 },
      { q: 'Pests of one crop do worse when…', options: ['That crop moves away', 'It is grown every year', 'It is watered more'], answer: 0 },
      { q: 'A good order is often…', options: ['Pulse then cereal', 'Cereal then the same cereal', 'Only flowers'], answer: 0 }] },
  { id: 'mulch', emoji: '🍂', title: 'Mulching (covering the soil)',
    what: 'Farmers cover the soil between plants with crop waste such as straw, stalks and dry leaves, instead of burning it.',
    why: 'The cover keeps the soil cool and moist, slows weeds and, as it rots, feeds earthworms and the tiny life in the soil.',
    quiz: [{ q: 'Mulch is…', options: ['Crop waste spread on the soil', 'A chemical', 'A kind of seed'], answer: 0 },
      { q: 'Under mulch the soil stays…', options: ['Hot and dry', 'Cool and moist', 'The same'], answer: 1 },
      { q: 'Instead of burning crop waste, farmers can…', options: ['Use it as mulch', 'Throw it in the river', 'Leave it on the road'], answer: 0 }] },
  { id: 'compost', emoji: '🟤', title: 'Compost',
    what: 'Farm waste, dung and leaves are piled or put in a pit, kept a little moist and turned now and then until they become dark, crumbly compost.',
    why: 'Compost slowly gives food to plants and helps the soil hold water and air.',
    quiz: [{ q: 'Compost is made from…', options: ['Farm waste and dung', 'Plastic', 'Stones'], answer: 0 },
      { q: 'A compost pile should be…', options: ['Bone dry', 'A little moist', 'Under water'], answer: 1 },
      { q: 'Good compost helps soil…', options: ['Hold water and air', 'Turn into sand', 'Stop all plants'], answer: 0 }] },
  { id: 'jeevamrut', emoji: '🫙', title: 'Jeevamrut',
    what: 'In natural farming, farmers mix desi cow dung and urine, jaggery, pulse flour, a handful of soil and water, leave it to ferment for a few days, and pour it on moist soil.',
    why: 'Farmers use it to wake up the tiny life in the soil. It is cheap and made on the farm.',
    science: 'Studies are mixed. Some show better soil life; others show lower yields in the first years when no other fertiliser is used. Scientists are still studying it.',
    quiz: [{ q: 'Jeevamrut is poured on…', options: ['Moist soil', 'Dry dust', 'Leaves only'], answer: 0 },
      { q: 'It is left to ferment for…', options: ['A few days', 'A year', 'One minute'], answer: 0 },
      { q: 'What do scientists say about it?', options: ['Results are mixed and still studied', 'It always doubles yield', 'It never works'], answer: 0 }] },
  { id: 'beejamrut', emoji: '🧪', title: 'Beejamrut (seed treatment)',
    what: 'Before sowing, natural farmers coat seeds with a mix of cow dung, urine, lime and water, then dry them in the shade.',
    why: 'Farmers say treated seeds come up more strongly and resist some soil diseases.',
    science: 'There is less research on it than on other seed treatments. Ask the KVK which treatment suits your crop.',
    quiz: [{ q: 'Beejamrut is used on…', options: ['Seeds before sowing', 'Grain after harvest', 'Animals'], answer: 0 },
      { q: 'After coating, seeds are dried…', options: ['In the shade', 'In an oven', 'In water'], answer: 0 },
      { q: 'Who can say which seed treatment suits your crop?', options: ['The Krishi Vigyan Kendra', 'Nobody', 'A shopkeeper selling it'], answer: 0 }] },
  { id: 'zeroTill', emoji: '🌱', title: 'Sowing without ploughing',
    what: 'Some farmers sow straight into the mulch and stubble of the last crop, without ploughing the field.',
    why: 'The soil keeps its structure, earthworm tunnels and moisture, and farmers save time and fuel.',
    science: 'It works well in some soils and crops (for example wheat after rice in north India) and less well in others. Weeds can be harder to manage.',
    quiz: [{ q: 'Zero tillage means…', options: ['Sowing without ploughing', 'Ploughing twice', 'Not sowing'], answer: 0 },
      { q: 'It helps keep…', options: ['Earthworm tunnels and moisture', 'Weeds away always', 'Pests on the farm'], answer: 0 },
      { q: 'Does it suit every farm?', options: ['Not always; it depends on soil and crop', 'Yes, always', 'Never'], answer: 0 }] },
  { id: 'bund', emoji: '🧱', title: 'Bunds (mud walls)',
    what: 'Farmers build low walls of earth around fields or along the slope.',
    why: 'Bunds stop rain from running off and carrying topsoil away. More water soaks into the ground and the well.',
    quiz: [{ q: 'A bund is…', options: ['A low earth wall', 'A water tank', 'A seed'], answer: 0 },
      { q: 'Bunds stop rain from…', options: ['Running off with the topsoil', 'Falling', 'Being clean'], answer: 0 },
      { q: 'Where do bunds often go?', options: ['Along the slope', 'On the roof', 'In the well'], answer: 0 }] },
  { id: 'farmPond', emoji: '🕳️', title: 'Farm ponds',
    what: 'Farmers dig a small pond at a low corner of the farm to collect rain water.',
    why: 'The pond saves water for a dry spell, and water that seeps down fills the ground water. Many states help farmers dig them.',
    quiz: [{ q: 'A farm pond collects…', options: ['Rain water', 'Seeds', 'Dung'], answer: 0 },
      { q: 'Where is it usually dug?', options: ['At a low corner', 'On the highest point', 'Inside the house'], answer: 0 },
      { q: 'Pond water helps most in…', options: ['A dry spell', 'A flood', 'Winter fog'], answer: 0 }] },
  { id: 'drip', emoji: '🚿', title: 'Drip irrigation',
    what: 'Thin pipes with small holes drop water slowly at the root of each plant.',
    why: 'Drip uses much less water than flooding a field and keeps leaves dry. Government schemes often help pay for drip kits.',
    quiz: [{ q: 'Drip lines put water…', options: ['At the root of each plant', 'All over the field', 'Only on leaves'], answer: 0 },
      { q: 'Compared with flooding, drip usually uses…', options: ['Less water', 'More water', 'The same'], answer: 0 },
      { q: 'Who may help pay for drip kits?', options: ['Government schemes', 'Nobody ever', 'The mandi'], answer: 0 }] },
  { id: 'dryspell', emoji: '☀️', title: 'Getting through a dry spell',
    what: 'In a long dry gap in the monsoon, farmers give life-saving water to the crop, cover the soil with mulch and sometimes thin out weak plants.',
    why: 'A little water at the right time and less loss from the soil can save a crop that would otherwise dry up.',
    quiz: [{ q: 'In a dry spell, mulch helps by…', options: ['Keeping moisture in', 'Making it hotter', 'Nothing'], answer: 0 },
      { q: 'A "life-saving" watering is…', options: ['A little water at the right time', 'Flooding every day', 'No water'], answer: 0 },
      { q: 'Weather forecasts help farmers…', options: ['Plan watering and sowing', 'Change the rain', 'Nothing'], answer: 0 }] },
  { id: 'neem', emoji: '🌿', title: 'Neem spray',
    what: 'Farmers soak crushed neem leaves or seed kernels in water, strain it and spray it on crops when pests appear.',
    why: 'Neem puts many insects off eating and laying eggs, and it breaks down quickly.',
    science: 'Neem works against some pests better than others. Spray in the evening and test on a few plants first; strong mixes can harm leaves.',
    quiz: [{ q: 'Neem spray is made from…', options: ['Neem leaves or kernels', 'Petrol', 'Salt'], answer: 0 },
      { q: 'Neem mainly…', options: ['Puts insects off eating', 'Feeds insects', 'Waters plants'], answer: 0 },
      { q: 'Before spraying a whole field, it is wise to…', options: ['Test on a few plants', 'Make it as strong as possible', 'Spray at noon'], answer: 0 }] },
  { id: 'perch', emoji: '🪶', title: 'Bird perches',
    what: 'Farmers put up T-shaped sticks in the field so birds can sit and watch the crop.',
    why: 'Birds like drongos and mynas eat caterpillars and other pests from the plants around the perch.',
    quiz: [{ q: 'A bird perch is…', options: ['A T-shaped stick', 'A cage', 'A net'], answer: 0 },
      { q: 'Birds on perches eat…', options: ['Caterpillars and pests', 'The soil', 'The well water'], answer: 0 },
      { q: 'The drongo is a…', options: ['Helpful bird', 'Pest', 'Seed'], answer: 0 }] },
  { id: 'trapCrop', emoji: '🌼', title: 'Trap crops: the marigold border',
    what: 'Farmers grow a row of marigold (genda) or another crop that pests like, along the border of the field.',
    why: 'Some pests go to the trap crop first, so fewer reach the main crop. Marigold flowers also sell well at festivals.',
    quiz: [{ q: 'A trap crop is grown to…', options: ['Pull pests away from the main crop', 'Feed the cow', 'Stop rain'], answer: 0 },
      { q: 'Where is it often grown?', options: ['On the border', 'Inside the house', 'In the well'], answer: 0 },
      { q: 'Marigold is called…', options: ['Genda', 'Ragi', 'Tur'], answer: 0 }] },
  { id: 'friends', emoji: '🐞', title: 'Friendly insects',
    what: 'Farmers learn to tell pests from friends like ladybird beetles, spiders and wasps, and keep flowers and cover on the farm for them.',
    why: 'Friendly insects eat pests for free. Spraying everything kills the friends too.',
    quiz: [{ q: 'A ladybird beetle is usually…', options: ['A friend that eats pests', 'A pest', 'A seed'], answer: 0 },
      { q: 'Friends live better where there are…', options: ['Flowers and cover', 'Bare dry soil', 'Fires'], answer: 0 },
      { q: 'Spraying everything can…', options: ['Kill the friends too', 'Only kill pests', 'Feed the soil'], answer: 0 }] },
  { id: 'cow', emoji: '🐄', title: 'The desi cow',
    what: 'Many small farms keep an Indian breed of cow (like Gir, Ongole or Deoni). Its dung and urine go into compost and jeevamrut.',
    why: 'The cow turns crop stalks into milk and manure, so little on the farm goes to waste.',
    quiz: [{ q: 'Which is an Indian cow breed?', options: ['Ongole', 'Jersey', 'Holstein'], answer: 0 },
      { q: 'Cow dung is used for…', options: ['Compost and jeevamrut', 'Drinking water', 'Seeds'], answer: 0 },
      { q: 'The cow eats…', options: ['Fodder like crop stalks', 'Plastic', 'Stones'], answer: 0 }] },
  { id: 'bullock', emoji: '🐂', title: 'Bullocks',
    what: 'A pair of bullocks pulls the plough and the cart on many small farms.',
    why: 'They cost no fuel, their dung goes back to the soil, and they work well on small plots.',
    quiz: [{ q: 'Bullocks usually work in…', options: ['Pairs', 'Groups of ten', 'Alone always'], answer: 0 },
      { q: 'Bullocks need no…', options: ['Fuel', 'Food', 'Water'], answer: 0 },
      { q: 'Working bullocks must be…', options: ['Fed and rested', 'Kept hungry', 'Worked all night'], answer: 0 }] },
  { id: 'goatHen', emoji: '🐐', title: 'Goats and hens',
    what: 'Small farms often keep a few goats and backyard hens.',
    why: 'Goats give milk and manure; hens give eggs and pick insects from the fields. Both bring money all year, not just at harvest.',
    quiz: [{ q: 'Backyard hens can help by…', options: ['Picking insects', 'Ploughing', 'Pumping water'], answer: 0 },
      { q: 'Goat manure goes into…', options: ['Compost', 'The well', 'Seed bags'], answer: 0 },
      { q: 'Small animals bring money…', options: ['All year', 'Only at harvest', 'Never'], answer: 0 }] },
  { id: 'bees', emoji: '🐝', title: 'Bees on the farm',
    what: 'Farmers keep bee boxes near crops and fruit trees.',
    why: 'Bees carry pollen from flower to flower, which helps many crops set more seed and fruit, and they give honey.',
    science: 'How much bees help depends on the crop: many pulses, oilseeds and fruits gain a lot; wind-pollinated grains like jowar gain little.',
    quiz: [{ q: 'Bees carry…', options: ['Pollen', 'Soil', 'Water'], answer: 0 },
      { q: 'Bees help most with…', options: ['Many fruits, pulses and oilseeds', 'Every crop the same', 'No crops'], answer: 0 },
      { q: 'Bee boxes also give…', options: ['Honey', 'Milk', 'Eggs'], answer: 0 }] },
  { id: 'seeds', emoji: '🫘', title: 'Saving your own seed',
    what: 'Farmers keep the best grain of a good harvest, dry it well and store it for next season, and share it through village seed banks.',
    why: 'Local seed is used to the local soil and weather and costs nothing. Seed banks keep old varieties alive.',
    science: 'Seed saved from hybrid crops does not grow true to type; saving works with open-pollinated and traditional varieties.',
    quiz: [{ q: 'Which seed is good to keep?', options: ['From the best plants', 'From the weakest plants', 'Any wet grain'], answer: 0 },
      { q: 'Seed from hybrid crops…', options: ['Does not grow true to type', 'Is always the best', 'Cannot be sown'], answer: 0 },
      { q: 'A village seed bank…', options: ['Keeps and shares local seed', 'Lends money', 'Sells chemicals'], answer: 0 }] },
  { id: 'mandi', emoji: '🏪', title: 'Selling at the mandi',
    what: 'Farmers watch mandi prices, sell part of the crop when prices are good and store the rest well.',
    why: 'Prices often fall right after harvest when everyone sells. Selling a little at a time can earn more. The government also sets minimum support prices for some crops.',
    quiz: [{ q: 'Prices are often lowest…', options: ['Right after harvest', 'Before sowing', 'Always the same'], answer: 0 },
      { q: 'Selling a little at a time can…', options: ['Earn more', 'Always lose money', 'Spoil the grain'], answer: 0 },
      { q: 'MSP stands for…', options: ['Minimum support price', 'Market seed plan', 'Monsoon start point'], answer: 0 }] },
  { id: 'soilHealth', emoji: '🪱', title: 'Soil health',
    what: 'Farmers can test their soil through the Soil Health Card scheme and watch for earthworms, dark crumbly soil and good smell.',
    why: 'Healthy soil holds water, feeds plants and keeps the farm going for the next generation.',
    quiz: [{ q: 'A sign of living soil is…', options: ['Earthworms', 'Cracks and dust only', 'A bad smell'], answer: 0 },
      { q: 'Farmers can test soil through…', options: ['The Soil Health Card scheme', 'A weather app', 'The mandi'], answer: 0 },
      { q: 'Healthy soil…', options: ['Holds water and feeds plants', 'Needs no care', 'Is always sandy'], answer: 0 }] },
  // ---- new in Kheti Duniya (drafts too)
  { id: 'seasons', emoji: '🗓️', title: 'Kharif, Rabi and Zaid',
    what: 'Indian farmers plan the year in crop seasons: Kharif crops are sown with the monsoon (about June to October), Rabi crops in the cool months (about November to March), and short Zaid crops in the summer between them.',
    why: 'Each crop does best in the heat, rain and day length of its own season, so sowing in season saves water and work and gives a better harvest.',
    quiz: [{ q: 'Kharif crops are sown with…', options: ['The monsoon', 'The winter cold', 'The summer heat only'], answer: 0 },
      { q: 'Wheat and chana are mostly…', options: ['Kharif crops', 'Rabi crops', 'Zaid crops'], answer: 1 },
      { q: 'Zaid crops grow…', options: ['In the short summer season', 'Only in the hills', 'All year round'], answer: 0 }] },
  { id: 'monsoon', emoji: '🌧️', title: 'Reading the monsoon',
    what: 'The south-west monsoon usually reaches Kerala in early June and spreads north over the following weeks. Farmers watch the local forecast and the soil before sowing, because the first showers can be followed by a dry break.',
    why: 'Sowing into soil that is wet deep enough helps seeds survive a dry break after the first rain, so fewer fields need sowing again.',
    science: 'The India Meteorological Department gives forecasts by district, and Krishi Vigyan Kendras turn them into farm advice.',
    quiz: [{ q: 'The monsoon usually reaches India first in…', options: ['Kerala', 'Punjab', 'Rajasthan'], answer: 0 },
      { q: 'After the first shower there can be…', options: ['A dry break', 'Only more rain', 'Snow'], answer: 0 },
      { q: 'Before sowing, farmers check…', options: ['That the soil is wet deep enough', 'Only the calendar', 'Nothing'], answer: 0 }] },
  { id: 'weeding', emoji: '🌿', title: 'Weeds and weeding',
    what: 'Farmers pull or hoe weeds while they are small, especially in the first weeks after sowing, and cover the soil with mulch to keep new weeds from coming up.',
    why: 'Weeds take the same water, light and soil food as the crop. Young crop plants suffer most, so early weeding matters most.',
    quiz: [{ q: 'Weeds take…', options: ['Water, light and soil food', 'Nothing from the crop', 'Only pests away'], answer: 0 },
      { q: 'The most important time to weed is…', options: ['The first weeks after sowing', 'Just before harvest', 'Never'], answer: 0 },
      { q: 'Mulch helps by…', options: ['Keeping new weeds from coming up', 'Feeding the weeds', 'Drying the soil'], answer: 0 }] },
  { id: 'handTools', emoji: '⛏️', title: 'Hand tools of the farm',
    what: 'Small farms use simple tools: a kudal or phawda (a hoe) to dig and turn soil, a khurpi (a small hand hoe) to weed and loosen soil around plants, and a sickle (hasiya or darati) to cut the harvest.',
    why: 'Clean, sharp tools need less effort and do less harm to plants. Wiping soil off and keeping them dry stops rust.',
    quiz: [{ q: 'A khurpi is used to…', options: ['Weed and loosen soil around plants', 'Carry water', 'Store grain'], answer: 0 },
      { q: 'A sickle is used to…', options: ['Cut the harvest', 'Dig a well', 'Spray neem'], answer: 0 },
      { q: 'Tools last longer when…', options: ['Kept clean and dry', 'Left in the rain', 'Never sharpened'], answer: 0 }] },
  { id: 'mixedCrop', emoji: '🌾', title: 'Growing crops together',
    what: 'Many farmers grow two or more crops in the same field, such as rows of tur between rows of jowar or bajra. This is called intercropping or mixed cropping.',
    why: 'Different crops use the soil and light in different ways, a pulse adds nitrogen, and if one crop fails in a bad year the other may still give something.',
    quiz: [{ q: 'Rows of tur between jowar is…', options: ['Intercropping', 'Ploughing', 'Mulching'], answer: 0 },
      { q: 'One reason to grow crops together is…', options: ['Less risk if one crop fails', 'More weeds', 'Less food'], answer: 0 },
      { q: 'In a mix, the pulse helps by…', options: ['Adding nitrogen to the soil', 'Taking all the water', 'Calling pests'], answer: 0 }] },
  { id: 'drying', emoji: '🌞', title: 'Drying the harvest',
    what: 'After harvest, farmers dry grain and pulses in the sun on a clean floor or tarpaulin, turning them often, until they are dry enough to store.',
    why: 'Grain stored while still damp can grow mould and heat up, and insects multiply faster. Well-dried grain keeps for many months.',
    quiz: [{ q: 'Grain is dried before storing to stop…', options: ['Mould and insects', 'It from being sold', 'Rain'], answer: 0 },
      { q: 'A good place to dry grain is…', options: ['A clean floor or tarpaulin', 'Wet ground', 'Inside a closed tin'], answer: 0 },
      { q: 'While drying, the grain should be…', options: ['Turned often', 'Never touched', 'Watered'], answer: 0 }] },
  { id: 'storage', emoji: '🏺', title: 'Storing grain',
    what: 'Farmers keep dried grain in clean, dry containers that close well, such as metal bins or sealed bags, raised off the floor. Some families also mix in dried neem leaves, an old practice.',
    why: 'A dry, closed container keeps out moisture, insects and rats, so less of the harvest is lost.',
    science: 'Neem leaves in stored grain are a traditional practice; studies show mixed results, and well-sealed storage matters most.',
    quiz: [{ q: 'Good grain storage is…', options: ['Clean, dry and closed', 'Open and damp', 'On wet soil'], answer: 0 },
      { q: 'Raising containers off the floor helps keep away…', options: ['Damp and pests', 'Sunlight', 'Buyers'], answer: 0 },
      { q: 'What matters most in storage?', options: ['Dry grain in a sealed container', 'Only neem leaves', 'A bright colour'], answer: 0 }] },
  { id: 'msp', emoji: '📋', title: 'Minimum Support Price',
    what: 'For some crops, the Government of India announces a Minimum Support Price (MSP) before the season, and government agencies buy some crops at that price in many places.',
    why: 'MSP gives farmers a floor price they can plan around. Which crops are bought, where and how much changes, so farmers check the latest official notice.',
    science: 'How much MSP helps depends on whether there is buying near the farm; many farmers still sell below it at local markets.',
    quiz: [{ q: 'MSP is announced by…', options: ['The Government of India', 'A shopkeeper', 'The weather office'], answer: 0 },
      { q: 'MSP is announced…', options: ['Before the season', 'After all the crop is sold', 'Every hour'], answer: 0 },
      { q: 'To know the current MSP, farmers check…', options: ['The latest official notice', 'An old poster', 'A guess'], answer: 0 }] },
  // ---- region lessons, taught by the farmers you visit (round 8)
  { id: 'tanks', emoji: '🏞️', title: 'Village tanks of the Deccan',
    what: 'Across the Deccan, villages built tanks (cheruvu in Telugu, kere in Kannada): earth walls across a slope that catch monsoon run-off. Farmers below use the water for crops, and the stored water also soaks into the ground and fills wells.',
    why: 'Rain in the Deccan comes in a few months and often in heavy bursts. A tank holds it for the dry months, and removing the silt every few years keeps it holding water.',
    quiz: [{ q: 'A village tank catches…', options: ['Monsoon run-off', 'Sea water', 'Snow'], answer: 0 },
      { q: 'Water stored in a tank also…', options: ['Soaks in and fills wells', 'Makes the soil salty always', 'Disappears at once'], answer: 0 },
      { q: 'Tanks keep holding water when…', options: ['The silt is removed now and then', 'They are left to fill with silt', 'They are covered with plastic'], answer: 0 }] },
  { id: 'redSoil', emoji: '🟥', title: 'Red soils',
    what: 'Much of the Deccan has red soil, coloured by iron. It drains fast and holds little water and plant food, so farmers grow hardy millets and pulses, and add compost and mulch.',
    why: 'Adding organic matter helps a sandy red soil hold more water and food, so crops last longer between rains.',
    quiz: [{ q: 'Red soil gets its colour from…', options: ['Iron', 'Salt', 'Ash'], answer: 0 },
      { q: 'Red soil usually…', options: ['Drains fast and holds little water', 'Stays wet for months', 'Never needs care'], answer: 0 },
      { q: 'Farmers improve red soil by adding…', options: ['Compost and mulch', 'More sand', 'Nothing'], answer: 0 }] },
  { id: 'paddyNursery', emoji: '🌱', title: 'Paddy nursery and transplanting',
    what: 'In the Godavari delta and many rice areas, farmers first raise rice seedlings close together in a small nursery bed, then pull them and plant them in rows in the flooded, puddled field after a few weeks.',
    why: 'The young plants get a strong start in a small area that is easy to look after, and planting in rows helps weeding and gives each plant room.',
    science: 'Methods like the System of Rice Intensification (SRI) transplant younger seedlings, wider apart, with less standing water. Results vary from place to place.',
    quiz: [{ q: 'Rice seedlings are first raised in…', options: ['A small nursery bed', 'The store room', 'A tree'], answer: 0 },
      { q: 'Seedlings are then planted…', options: ['In rows in the field', 'On the roof', 'In sacks'], answer: 0 },
      { q: 'Planting in rows helps…', options: ['Weeding and room for each plant', 'Pests hide', 'Nothing'], answer: 0 }] },
  { id: 'cyclone', emoji: '🌀', title: 'Getting ready for cyclones',
    what: 'On the east coast, cyclones can strike, especially around October and November. Farmers keep drainage channels clear, harvest ripe crops early when a warning comes, and keep seed and animals safe.',
    why: 'Clear drains let flood water leave the fields faster, so fewer plants rot. Acting on official warnings saves both the harvest and lives.',
    quiz: [{ q: 'On the east coast, cyclones often come around…', options: ['October and November', 'Only in January', 'Never'], answer: 0 },
      { q: 'Clear drainage channels help water…', options: ['Leave the fields faster', 'Stay longer', 'Turn salty'], answer: 0 },
      { q: 'When an official warning comes, farmers…', options: ['Harvest ripe crops early and keep safe', 'Ignore it', 'Sow new seed'], answer: 0 }] },
  { id: 'wheatTiming', emoji: '⏰', title: 'Sowing wheat on time',
    what: 'In the Gangetic plain, farmers try to sow wheat in November, as soon as the field is ready after the rice harvest.',
    why: 'Wheat sown late fills its grain in the hot days of March and April. Heat at that time shrinks the grain and cuts the harvest.',
    quiz: [{ q: 'In the Gangetic plain, wheat is best sown around…', options: ['November', 'June', 'April'], answer: 0 },
      { q: 'Late wheat fills its grain in…', options: ['Hot days', 'Cool nights only', 'The monsoon'], answer: 0 },
      { q: 'Heat when the grain fills…', options: ['Shrinks the grain', 'Makes bigger grain', 'Does nothing'], answer: 0 }] },
  { id: 'relayPulses', emoji: '🫘', title: 'Pulses into standing rice',
    what: 'In parts of Bihar, Bengal and Odisha, farmers scatter lentil or khesari seed into the rice field a few days before the rice harvest. This is called paira or utera cropping.',
    why: 'The pulse seed sprouts in the moisture left in the soil after the rice, so a second crop grows with little or no watering, and it adds nitrogen.',
    quiz: [{ q: 'In paira cropping, pulse seed is scattered…', options: ['Into standing rice before harvest', 'On the road', 'In the store'], answer: 0 },
      { q: 'The pulse grows on…', options: ['Moisture left in the soil', 'Daily flooding', 'Snow'], answer: 0 },
      { q: 'A pulse after rice also…', options: ['Adds nitrogen to the soil', 'Takes all the soil food', 'Brings floods'], answer: 0 }] },
  { id: 'homeGarden', emoji: '🥥', title: 'Kerala home gardens',
    what: 'Many Kerala homes grow a mixed garden in layers: coconut palms at the top, pepper vines climbing them, banana and fruit trees below, and tubers like tapioca and vegetables near the ground.',
    why: 'Each layer uses light and space that the others leave, the garden gives food and income all year, and the shade and leaf litter protect the soil from the heavy rain.',
    quiz: [{ q: 'In a Kerala home garden, pepper vines often climb…', options: ['Coconut palms', 'The house wall only', 'Nothing'], answer: 0 },
      { q: 'Growing in layers uses…', options: ['Light and space better', 'Less of the land', 'Only one crop'], answer: 0 },
      { q: 'Leaf litter in the garden…', options: ['Protects the soil from heavy rain', 'Kills the trees', 'Brings floods'], answer: 0 }] },
  { id: 'heavyRain', emoji: '⛆', title: 'Farming in very heavy rain',
    what: 'Where the monsoon is very heavy, as on the Kerala coast, farmers plant on raised mounds and beds, dig channels between them, and keep the soil covered with plants or mulch.',
    why: 'Raised beds keep roots out of standing water, channels carry extra water away, and a covered soil does not wash away in the downpours.',
    quiz: [{ q: 'In very heavy rain, farmers plant on…', options: ['Raised mounds and beds', 'Low wet ground', 'Bare slopes'], answer: 0 },
      { q: 'Channels between beds…', options: ['Carry extra water away', 'Hold water on the roots', 'Are for walking only'], answer: 0 },
      { q: 'Covered soil in heavy rain…', options: ['Does not wash away', 'Washes away faster', 'Turns salty'], answer: 0 }] },
  { id: 'khejri', emoji: '🌳', title: 'The khejri tree of the Thar',
    what: 'In the Thar desert, farmers keep khejri trees standing in their fields. The leaves are fodder for animals, the young pods (sangri) are cooked as food, and the fallen leaves enrich the sand.',
    why: 'The khejri has very deep roots and fixes nitrogen, so crops under it often do well, and it gives food and fodder in drought years when crops fail.',
    quiz: [{ q: 'Khejri leaves are used as…', options: ['Fodder for animals', 'Fuel for tractors', 'Roof tiles'], answer: 0 },
      { q: 'Sangri is…', options: ['The young pods, cooked as food', 'A kind of well', 'A desert wind'], answer: 0 },
      { q: 'Khejri helps crops because it…', options: ['Fixes nitrogen and enriches the sand', 'Takes all the light', 'Brings pests'], answer: 0 }] },
  { id: 'tanka', emoji: '🪣', title: 'Tankas and johads',
    what: 'In the dry west, families catch rain in a tanka, a covered underground tank fed from a clean sloping yard, and villages build johads, small earthen ponds with a wall on one side.',
    why: 'In a place with very little rain, every shower counts. A covered tanka keeps drinking water clean, and a johad holds water for animals and lets it soak in to fill wells.',
    quiz: [{ q: 'A tanka is…', options: ['A covered underground rain tank', 'A crop', 'A kind of plough'], answer: 0 },
      { q: 'A johad is…', options: ['A small earthen pond', 'A tree', 'A market'], answer: 0 },
      { q: 'Water from a johad also…', options: ['Soaks in and fills wells', 'Turns into salt', 'Is never used'], answer: 0 }] },
];

export const lessonOf = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);

// ------------------------------------------------------------------ which lessons may show

export interface LessonGate { checked: Set<string>; showDrafts: boolean; all: boolean; known: boolean }
let gate: LessonGate = { checked: new Set(), showDrafts: false, all: false, known: false };
/** Sets which lessons may show (lessonsApi.ts asks the server). */
export function setGate(g: LessonGate): void { gate = g; }
export const currentGate = () => gate;

export const isChecked = (id: string, g = gate) => g.all || g.checked.has(id);
export const mayShow = (id: string, g = gate) => isChecked(id, g) || g.showDrafts;

/** Options are shown in a mixed order (the same each time), so the right answer isn't always in one place. */
export function optionOrder(lessonId: string, qi: number): number[] {
  let h = 7; for (const c of `${lessonId}:${qi}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [[0, 1, 2], [1, 2, 0], [2, 0, 1], [1, 0, 2], [2, 1, 0], [0, 2, 1]][h % 6];
}

/** Seed packets given the first time you pass a lesson's check. */
export const CHECK_SEEDS = 2;
/** Points a passed check is worth (the server pays coins for them, with a daily limit). */
export const CHECK_POINTS = 4;

/** The lesson that opens the first time you do something. */
export const LESSON_FOR_ACTION: Record<string, string> = {
  till: 'handTools', water: 'watering', weed: 'weeding', harvest: 'drying', offSeason: 'seasons', rain: 'monsoon',
  mulch: 'mulch', compost: 'compost', jeevamrut: 'jeevamrut', beejamrut: 'beejamrut', bund: 'bund', pond: 'farmPond', drip: 'drip',
  neem: 'neem', makeNeem: 'neem', brew: 'jeevamrut', perch: 'perch', cow: 'cow', bullock: 'bullock', goats: 'goatHen', hens: 'goatHen', bees: 'bees', sell: 'mandi', store: 'storage',
  thirsty: 'dryspell', pests: 'friends',
};
/** The lesson that opens the first time you sow a crop. */
export const LESSON_FOR_CROP: Record<string, string> = { jowar: 'millets', bajra: 'millets', ragi: 'millets', tur: 'pulses', moong: 'pulses', chana: 'pulses', genda: 'trapCrop' };
