import { useCallback, useRef, useState } from 'react';
import { Image, Linking, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Page, Card, Button, Chips, Field, S, C } from '../components/hub-ui';
import { useSession } from '../lib/session';
import { allowedSubjects, subjectAllowed, practiceSubjects } from '../lib/subjectAccess';
import { getMyResources, type MyResource } from '../data/myResources';
import { resources } from '../data/resources';
import { starterMaterials } from '../data/starterMaterials';
import { levels } from '../data/catalog';
import { examples } from '../data/flashExamples';
import { slidesFor, safeWebUrl, type Slide } from '../lib/presentation';

type Deck = { title: string; subject: string; slides: Slide[] };
const categories=['My library','Starter materials','Quick practice','Videos & games'] as const;

export default function Presentation() {
  const { member }=useSession();
  const allowed=allowedSubjects(member);
  const [items,setItems]=useState<MyResource[]>([]);
  const [loading,setLoading]=useState(true);
  const [category,setCategory]=useState<string>(categories[0]);
  const [filter,setFilter]=useState('');
  const [grade,setGrade]=useState<string>(levels[1]);
  const [deck,setDeck]=useState<Deck|null>(null);
  const [index,setIndex]=useState(0);
  const [answer,setAnswer]=useState(false);
  const [notice,setNotice]=useState('');
  const ownsFullscreen=useRef(false);
  const fullscreenGeneration=useRef(0);
  const {width,height}=useWindowDimensions();
  const leaveFullscreen=useCallback(()=>{
    fullscreenGeneration.current++;
    if(Platform.OS==='web'&&typeof document!=='undefined'&&ownsFullscreen.current&&document.fullscreenElement===document.documentElement) {
      void document.exitFullscreen().catch(()=>{});
    }
    ownsFullscreen.current=false;
  },[]);
  useFocusEffect(useCallback(()=>{
    let alive=true;
    setDeck(null);setIndex(0);setAnswer(false);setNotice('');setItems([]);setLoading(true);
    if(member?.role==='teacher')getMyResources().then(rows=>{if(alive){setItems(rows);setLoading(false);}}).catch(()=>{if(alive)setLoading(false);});
    else setLoading(false);
    return()=>{alive=false;leaveFullscreen();};
  },[member?.uid,member?.role,member?.subject,member?.position,leaveFullscreen]));
  function start(title:string,subject:string,slides:Slide[]){
    if(!subjectAllowed(allowed,subject))return;
    if(!slides.length){setNotice('This resource has no presentable content. Edit it in your library first.');return;}
    setNotice('');setIndex(0);setAnswer(false);setDeck({title,subject,slides});
  }
  function fullScreen(){
    if(Platform.OS!=='web'||typeof document==='undefined'){setNotice('Presentation view is ready. Use your phone’s screen mirroring or HDMI connection.');return;}
    if(document.fullscreenElement){if(ownsFullscreen.current){leaveFullscreen();setNotice('');}else setNotice('Browser is already in full screen. Press Esc to exit if needed.');return;}
    const el=document.documentElement;
    if(!el.requestFullscreen){setNotice('Full screen is unavailable in this browser. On a laptop try F11.');return;}
    const generation=++fullscreenGeneration.current;
    void el.requestFullscreen().then(()=>{
      if(generation!==fullscreenGeneration.current){if(document.fullscreenElement===el)void document.exitFullscreen().catch(()=>{});return;}
      ownsFullscreen.current=true;setNotice('');
    }).catch(()=>setNotice('Browser full screen was unavailable. On a laptop try F11.'));
  }
  function stop(){leaveFullscreen();setDeck(null);setAnswer(false);setIndex(0);setNotice('');}
  function move(delta:number){if(!deck)return;setIndex(i=>Math.max(0,Math.min(deck.slides.length-1,i+delta)));setAnswer(false);}
  function openExternal(url:string){
    const safe=safeWebUrl(url);if(!safe)return;
    void Linking.openURL(safe).catch(()=>{setNotice('Unable to open this learning website. Check your connection.');});
  }
  const matches=(r:{title:string;subject:string})=>subjectAllowed(allowed,r.subject)&&`${r.title} ${r.subject}`.toLowerCase().includes(filter.trim().toLowerCase());
  if(member?.role!=='teacher')return <Page title="Access restricted" back><Text style={S.sub}>Sign in with a teacher account to present classroom materials.</Text></Page>;
  if(deck&&subjectAllowed(allowed,deck.subject)){
    const slide=deck.slides[index];
    if(!slide)return <Page title="Presentation ended" back><Button title="Choose another resource" onPress={stop}/></Page>;
    const font=Math.min(72,Math.max(27,width*.055));
    return <SafeAreaView style={{flex:1,backgroundColor:C.ink}} edges={['top','bottom','left','right']}>
      <View style={{flex:1,padding:12,gap:9,width:'100%',maxWidth:1600,alignSelf:'center'}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
          <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>TEACHERHUB · {deck.subject}</Text>
          <View style={S.row}><Text style={{color:'#fff',fontWeight:'700'}}>{index+1} / {deck.slides.length}</Text><Button secondary title="Full screen" onPress={fullScreen}/><Button secondary title="Exit presentation" onPress={stop}/></View>
        </View>
        <ScrollView style={{flex:1,backgroundColor:C.paper,borderRadius:22}} contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',padding:Math.max(18,Math.min(40,width*.035)),gap:18}}>
          {slide.image&&<Image source={{uri:slide.image}} resizeMode="contain" style={{width:'100%',height:Math.max(110,Math.min(310,height*.32)),borderRadius:15}}/>}
          <Text style={{fontSize:slide.question.length>180?Math.max(21,font*.58):font,fontWeight:'800',color:C.ink,textAlign:'center'}}>{slide.question}</Text>
          {answer&&slide.answer&&<View style={{backgroundColor:C.soft,padding:18,borderRadius:16,width:'100%'}}><Text style={{fontSize:Math.max(24,font*.75),fontWeight:'700',color:C.accent,textAlign:'center'}}>{slide.answer}</Text></View>}
          {slide.url&&<><Text style={S.sub}>Opens an external learning website. Its controls and content are managed by that provider.</Text><Button title="Open learning website" onPress={()=>openExternal(slide.url!)}/></>}
        </ScrollView>
        {!!notice&&<Text style={{color:'#fff'}}>{notice}</Text>}
        <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
          <Button secondary title="‹ Previous" disabled={index===0} onPress={()=>move(-1)}/>
          {slide.answer&&<Button title={answer?'Hide answer':'Reveal answer'} onPress={()=>setAnswer(v=>!v)}/>}
          <Button secondary title={index===deck.slides.length-1?'Finish':'Next ›'} onPress={()=>index===deck.slides.length-1?stop():move(1)}/>
        </View>
      </View>
    </SafeAreaView>;
  }
  const fromLibrary=items.filter(matches);
  const starters=starterMaterials.filter(matches);
  const external=resources.filter(r=>['Videos','Games','Online Activities'].includes(r.type)&&matches(r)&&safeWebUrl(r.url));
  const practice=allowed.filter(s=>practiceSubjects.some(p=>p===s));
  return <Page title="Present to Classroom" subtitle="A big-screen workspace for your teaching materials." back>
    <Card style={{backgroundColor:C.soft,borderColor:C.accent}}>
      <Text style={S.eyebrow}>CONNECT A PROJECTOR OR SMARTBOARD</Text>
      <Text style={S.h3}>Laptop / HDMI</Text><Text style={S.sub}>Connect the cable, then on Windows press Win + P and choose Duplicate. Open a resource and tap Full screen.</Text>
      <Text style={S.h3}>Phone / wireless display</Text><Text style={S.sub}>Use Smart View, Cast or AirPlay with a compatible receiver. Connect from your device settings first.</Text>
      <Text style={S.h3}>Smartboard browser</Text><Text style={S.sub}>Open the TeacherHub website on the classroom display. Sign out when finished.</Text>
      <Text style={S.sub}>Choose and preview materials privately before mirroring. Stop sharing before opening student registers, attendance or other private screens.</Text>
    </Card>
    <Chips items={categories} value={category} onChange={v=>{setCategory(v);setFilter('');setNotice('');}}/>
    {!!notice&&<Text style={{color:C.danger}}>{notice}</Text>}
    {category!=='Quick practice'&&<Field value={filter} onChangeText={setFilter} placeholder="Search allowed materials"/>}
    {category==='My library'&&<>
      {loading?<Text style={S.sub}>Loading your private library…</Text>:!fromLibrary.length?<Card><Text style={S.sub}>No matching saved materials. Create some in Teacher Studio or choose starter materials.</Text></Card>:fromLibrary.map(r=><Card key={r.id}><Text style={S.h3}>{r.title}</Text><Text style={S.sub}>{r.subject} · {r.type}</Text><Button title="Present" onPress={()=>start(r.title,r.subject,slidesFor(r))}/></Card>)}
    </>}
    {category==='Starter materials'&&<>
      {!starters.length&&<Text style={S.sub}>No matching starter materials.</Text>}
      {starters.map(r=><Card key={r.id}><Text style={S.h3}>{r.title}</Text><Text style={S.sub}>{r.subject} · {r.level}</Text><Button title="Present" onPress={()=>start(r.title,r.subject,slidesFor(r))}/></Card>)}
    </>}
    {category==='Quick practice'&&<Card><Text style={S.h3}>Subject practice · question and answer</Text><Chips items={levels} value={grade} onChange={setGrade}/>{!practice.length&&<Text style={S.sub}>No built-in practice for your assigned subject.</Text>}{practice.map(subject=><Button key={subject} title={`Start ${subject} practice`} onPress={()=>{const cards=examples(subject,grade);start(`${subject} practice`,subject,cards);}}/>)}</Card>}
    {category==='Videos & games'&&<>
      {!external.length&&<Text style={S.sub}>No matching video or game links.</Text>}
      {external.map(r=><Card key={r.id}><Text style={S.h3}>{r.title}</Text><Text style={S.sub}>{r.subject} · {r.type}</Text><Button title="Open presentation" onPress={()=>start(r.title,r.subject,[{question:r.title,url:safeWebUrl(r.url)}])}/></Card>)}
    </>}
    <Button secondary title="Back to dashboard" onPress={()=>router.replace('/')}/>
  </Page>;
}
