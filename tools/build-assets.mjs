// KayKit(CC0) 원본에서 게임에 쓰는 것만 추려 assets/*.glb 를 만든다.
// 사용: node build-assets.mjs <kaykit 저장소들이 있는 폴더> <출력 폴더>
import {NodeIO,Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,resample,quantize,mergeDocuments,unpartition,weld} from '@gltf-transform/functions';
import fs from 'fs';
const [SRC,OUT]=process.argv.slice(2);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const A=SRC+'/kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures/';
const S=SRC+'/kaykit-character-pack-skeletons-1.0/addons/kaykit_character_pack_skeletons/';
const D=SRC+'/kaykit-dungeon-remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf/';
const H=SRC+'/kaykit-halloween-bits-1.0/addons/kaykit_halloween_bits/Assets/gltf/';
const killAnim=a=>{a.listChannels().forEach(c=>c.dispose());a.listSamplers().forEach(c=>c.dispose());a.dispose()};
const save=async(d,n)=>{const b=await io.writeBinary(d);fs.writeFileSync(OUT+'/'+n,b);console.log(n,(b.length/1024|0)+'KB')};
const chars={knight:A+'Characters/gltf/Knight.glb',barbarian:A+'Characters/gltf/Barbarian.glb',mage:A+'Characters/gltf/Mage.glb',rogue:A+'Characters/gltf/Rogue_Hooded.glb',
 sk_minion:S+'Characters/gltf/Skeleton_Minion.glb',sk_warrior:S+'Characters/gltf/Skeleton_Warrior.glb',sk_rogue:S+'Characters/gltf/Skeleton_Rogue.glb',sk_mage:S+'Characters/gltf/Skeleton_Mage.glb'};
const drop=/^(1H_Axe_Offhand|Mug|1H_Axe|Badge_Shield|Rectangle_Shield|Spike_Shield|1H_Sword_Offhand|1H_Crossbow|2H_Crossbow|Throwable|Spellbook|Spellbook_open|1H_Wand)$/;
for(const [n,f] of Object.entries(chars)){const d=await io.read(f);d.getRoot().listAnimations().forEach(killAnim);
 d.getRoot().listNodes().forEach(x=>{if(drop.test(x.getName()))x.dispose()});
 await d.transform(prune({keepLeaves:true}),dedup());await save(d,n+'.glb')}
const HC=['1H_Melee_Attack_Chop','1H_Melee_Attack_Slice_Diagonal','1H_Melee_Attack_Slice_Horizontal','1H_Melee_Attack_Stab','2H_Melee_Attack_Chop','2H_Melee_Attack_Slice','2H_Melee_Attack_Spin','2H_Melee_Attack_Spinning','2H_Melee_Attack_Stab','2H_Melee_Idle','Block','Block_Attack','Blocking','Cheer','Death_A','Dodge_Forward','Dodge_Backward','Dodge_Left','Dodge_Right','Dualwield_Melee_Attack_Chop','Dualwield_Melee_Attack_Slice','Dualwield_Melee_Attack_Stab','Hit_A','Idle','Interact','Jump_Full_Short','Lie_Idle','Lie_StandUp','Running_A','Running_B','Sit_Floor_Idle','Spellcast_Raise','Spellcast_Shoot','Spellcast_Long','Throw','Unarmed_Idle','Use_Item','Walking_A','Walking_Backwards'];
const SC=['1H_Melee_Attack_Chop','1H_Melee_Attack_Jump_Chop','1H_Melee_Attack_Slice_Horizontal','1H_Melee_Attack_Stab','1H_Ranged_Shoot','2H_Ranged_Aiming','2H_Ranged_Shoot','2H_Melee_Attack_Chop','2H_Melee_Attack_Slice','2H_Melee_Attack_Spin','2H_Melee_Attack_Spinning','Death_A','Death_C_Skeletons','Hit_A','Hit_B','Idle','Idle_B','Idle_Combat','Running_A','Running_C','Skeletons_Awaken_Floor','Spawn_Ground','Spawn_Air','Spellcast_Shoot','Spellcast_Raise','Spellcast_Summon','Spellcasting','Taunt','Taunt_Longer','Throw','Walking_A','Walking_D_Skeletons','Unarmed_Melee_Attack_Punch_A'];
for(const [n,f,L] of [['anims_hero',chars.knight,HC],['anims_skel',chars.sk_minion,SC]]){const d=await io.read(f);const have=new Set();
 for(const a of d.getRoot().listAnimations()){if(!L.includes(a.getName())){killAnim(a);continue}have.add(a.getName());
  for(const c of a.listChannels()){const t=c.getTargetNode()?.getName()||'';const p=c.getTargetPath();
   if(/IK|control/.test(t)||p==='scale'||(p==='translation'&&!/^(hips|root)$/.test(t))){const s=c.getSampler();c.dispose();if(!s.listParents().some(q=>q.propertyType==='AnimationChannel'))s.dispose()}}}
 L.filter(x=>!have.has(x)).forEach(x=>console.log('없는 동작',n,x));
 d.getRoot().listMeshes().forEach(m=>m.dispose());d.getRoot().listSkins().forEach(m=>m.dispose());d.getRoot().listMaterials().forEach(m=>m.dispose());d.getRoot().listTextures().forEach(m=>m.dispose());
 await d.transform(resample(),prune({keepLeaves:true}),dedup());await save(d,n+'.glb')}
async function pack(out,files){const d=new Document();const sc=d.createScene('s');
 for(const [name,f] of files){const s=await io.read(f);const before=new Set(d.getRoot().listScenes());mergeDocuments(d,s);
  const ns=d.getRoot().listScenes().filter(x=>!before.has(x))[0];const g=d.createNode('P_'+name);for(const c of ns.listChildren())g.addChild(c);sc.addChild(g);ns.dispose()}
 d.getRoot().setDefaultScene(sc);d.getRoot().listAnimations().forEach(killAnim);
 await d.transform(dedup(),prune({keepLeaves:true}),unpartition());await save(d,out)}
const dl='banner_patternA_red banner_patternB_blue banner_patternC_green banner_red banner_blue banner_triple_red banner_thin_red banner_thin_blue barrel_large barrel_large_decorated barrel_small barrel_small_stack barrier barrier_column barrier_corner barrier_half bed_floor bottle_A_brown bottle_C_green box_large box_small box_small_decorated box_stacked candle_lit candle_triple chest.glb chest_gold.glb coin coin_stack_large coin_stack_medium coin_stack_small column crates_stacked floor_dirt_large floor_dirt_large_rocky floor_tile_big_grate floor_tile_large floor_tile_large_rocks floor_tile_small floor_tile_small_broken_A floor_tile_small_broken_B floor_tile_small_decorated floor_tile_small_weeds_A floor_tile_small_weeds_B floor_wood_large floor_wood_large_dark floor_foundation_front keg key pillar pillar_decorated rubble_half rubble_large shelf_small_candles stairs stool sword_shield sword_shield_gold table_long_broken table_medium_tablecloth_decorated_B table_small_decorated_A torch_lit torch_mounted trunk_large_A trunk_medium_B wall wall_arched wall_archedwindow_gated wall_broken wall_corner wall_corner_small wall_cracked wall_doorway.glb wall_endcap wall_gated wall_half wall_pillar wall_shelves wall_Tsplit'.split(' ');
await pack('props_dungeon.glb',dl.map(n=>[n.replace('.glb',''),D+(n.endsWith('.glb')?n:n+'.gltf.glb')]));
const hl='arch arch_gate bench bone_A bone_B bone_C candle_melted coffin coffin_decorated crypt fence fence_broken fence_gate fence_pillar fence_pillar_broken floor_dirt floor_dirt_grave floor_dirt_small grave_A grave_A_destroyed grave_B gravemarker_A gravemarker_B gravestone lantern_hanging lantern_standing path_A path_B path_C path_D pillar plaque_candles post_lantern post_skull pumpkin_orange pumpkin_orange_jackolantern pumpkin_yellow_jackolantern pumpkin_orange_small ribcage shrine_candles skull skull_candle tree_dead_large tree_dead_large_decorated tree_dead_medium tree_dead_small tree_pine_orange_large tree_pine_orange_medium tree_pine_yellow_small'.split(' ');
await pack('props_grave.glb',hl.map(n=>[n,H+n+'.gltf']));
const al=['Skeleton_Axe','Skeleton_Blade','Skeleton_Crossbow','Skeleton_Shield_Large_A','Skeleton_Shield_Small_A','Skeleton_Staff','Skeleton_Arrow'].map(n=>[n,S+'Assets/gltf/'+n+'.gltf']).concat(['arrow','dagger','smokebomb','sword_2handed_color','axe_2handed','shield_spikes_color'].map(n=>[n,A+'Assets/gltf/'+n+'.gltf']));
await pack('props_weapon.glb',al);
