import React, { ReactNode } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, TextInput, TextInputProps, ViewStyle, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
export const C = { bg:'#F3F7FC', paper:'#FFFFFF', ink:'#193553', muted:'#526780', accent:'#2563B5', line:'#D9E5F2', soft:'#E3EEFC', gold:'#FFC65C', danger:'#B33F42' };
export const S = StyleSheet.create({ page:{flex:1,backgroundColor:C.bg}, body:{width:'100%',maxWidth:960,alignSelf:'center',padding:20,paddingBottom:36,gap:16}, title:{fontSize:30,fontWeight:'800',color:C.ink,letterSpacing:-0.8}, sub:{fontSize:14,color:C.muted,lineHeight:21}, eyebrow:{fontSize:11,fontWeight:'800',letterSpacing:2,color:C.accent}, h2:{fontSize:19,fontWeight:'800',color:C.ink}, h3:{fontSize:16,fontWeight:'700',color:C.ink}, card:{backgroundColor:C.paper,borderRadius:20,borderWidth:1,borderColor:C.line,padding:16,gap:9}, row:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}, input:{backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:12,padding:13,color:C.ink,fontSize:16}, button:{backgroundColor:C.accent,paddingHorizontal:16,paddingVertical:13,borderRadius:12,alignItems:'center',justifyContent:'center',minHeight:46}, buttonText:{color:'#fff',fontWeight:'700',fontSize:14}, chip:{borderWidth:1,borderColor:C.line,paddingHorizontal:12,paddingVertical:9,borderRadius:20,backgroundColor:C.paper}, chipText:{color:C.muted,fontWeight:'600',fontSize:13}, grid:{flexDirection:'row',flexWrap:'wrap',gap:10}, tile:{flexBasis:'47%',flexGrow:1,minWidth:130}, divider:{height:1,backgroundColor:C.line}, label:{fontWeight:'700',color:C.ink,fontSize:13} });

// Real stock photos (Pexels); loaded from public HTTPS image URLs.
const pexels = (id:string) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1000`;
const ART = {
  school: pexels('5415447'),
  classroom: pexels('8923154'),
  books: pexels('10638209'),
  studio: pexels('8613071'),
  science: pexels('8325761'),
  games: pexels('8535193'),
  staff: pexels('7710139'),
  reading: pexels('8613091'),
  maths: pexels('6623835'),
  arts: pexels('8612980'),
  learning: pexels('8923076'),
};
export type ArtName = keyof typeof ART;
function pictureFor(title: string): ArtName {
  const t=title.toLowerCase();
  if (/staff|profile|people/.test(t)) return 'staff';
  if (/school|admin|assignment/.test(t)) return 'school';
  if (/math/.test(t)) return 'maths';
  if (/science/.test(t)) return 'science';
  if (/art &|craft/.test(t)) return 'arts';
  if (/english|reading|story/.test(t)) return 'reading';
  if (/game|art &|entertainment/.test(t)) return 'games';
  if (/studio|flashcard|worksheet|lesson|quiz|create/.test(t)) return 'studio';
  if (/classroom|video|general/.test(t)) return 'learning';
  return 'books';
}
const fill = {position:'absolute' as const,top:0,right:0,bottom:0,left:0};
function PhotoBackdrop({id,opacity=0.4}:{id:ArtName;opacity?:number}) {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[fill,{overflow:'hidden'}]}>
    <Image accessible={false} source={{uri:ART[id]}} resizeMode="cover" style={[fill,{width:'100%',height:'100%',opacity}]}/>
  </View>;
}
export function PhotoHero({children,art='classroom',variant='teacher'}:{children:ReactNode;art?:ArtName;variant?:'admin'|'teacher'}) {
  return <View style={{borderRadius:24,overflow:'hidden',backgroundColor:variant==='admin'?C.ink:C.accent}}>
    <Image accessible={false} source={{uri:ART[art]}} style={{width:'100%',height:220,backgroundColor:C.soft}} resizeMode="cover"/>
    <View style={{height:5,backgroundColor:C.gold}}/><View style={{padding:20,gap:10}}>{children}</View>
  </View>;
}
export function Page({title,subtitle,children,back=false,headerAction}:{title:string;subtitle?:string;children:ReactNode;back?:boolean;headerAction?:ReactNode}) {
  const banner = ['resource library','teacher studio','classroom tools','my library','learning games','staff profile','staff management','school overview'].includes(title.toLowerCase());
  return <SafeAreaView style={S.page} edges={['top','left','right','bottom']}>
    <StatusBar style="dark"/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.body} showsVerticalScrollIndicator={false}>
      {back&&<Pressable accessibilityRole="button" onPress={()=>router.canGoBack()?router.back():router.replace('/')}><Text style={[S.label,{color:C.accent}]}>‹ Back</Text></Pressable>}
      {banner ? <View style={{backgroundColor:C.ink,borderRadius:22,overflow:'hidden',minHeight:172,padding:20,justifyContent:'center',gap:7}}>
        <PhotoBackdrop id={pictureFor(title)} opacity={1}/>
        <View pointerEvents="none" style={[fill,{backgroundColor:'rgba(19,45,75,0.58)'}]}/>
        <Text style={[S.eyebrow,{color:'#E3EEFC'}]}>TEACHERHUB  /  WORKSPACE</Text>
        <Text accessibilityRole="header" style={[S.title,{color:'#FFFFFF'}]}>{title}</Text>
        {subtitle&&<Text style={[S.sub,{color:'#F3F7FC'}]}>{subtitle}</Text>}
      </View> : <View style={{flexDirection:'row',alignItems:'flex-start',gap:10}}><View style={{flex:1,gap:5}}><Text style={S.eyebrow}>TEACHERHUB  /  WORKSPACE</Text><Text accessibilityRole="header" style={S.title}>{title}</Text>{subtitle&&<Text style={S.sub}>{subtitle}</Text>}</View>{headerAction}</View>}
      {children}
    </ScrollView>
  </SafeAreaView>;
}
export function Card({children,style}:{children:ReactNode;style?:ViewStyle}){return <View style={[S.card,style]}>{children}</View>}
export function Button({title,onPress,secondary=false,disabled=false}:{title:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[S.button,secondary&&{backgroundColor:C.soft},(disabled||pressed)&&{opacity:0.55}]}><Text style={[S.buttonText,secondary&&{color:C.ink}]}>{title}</Text></Pressable>}
export function Chips({items,value,onChange}:{items:readonly string[];value:string;onChange:(s:string)=>void}){return <View style={S.row}>{items.map(item=><Pressable key={item} accessibilityRole="button" accessibilityState={{selected:item===value}} onPress={()=>onChange(item)} style={[S.chip,item===value&&{backgroundColor:C.accent,borderColor:C.accent}]}><Text style={[S.chipText,item===value&&{color:'#fff'}]}>{item}</Text></Pressable>)}</View>}
export function Field(props:TextInputProps){return <TextInput placeholderTextColor={C.muted} {...props} style={[S.input,props.multiline&&{minHeight:110,textAlignVertical:'top'},props.style]}/>}
export function Tile({title,detail,mark,onPress}:{title:string;detail:string;mark:string;onPress:()=>void;tint?:string}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[S.card,S.tile,{padding:11,gap:9},pressed&&{opacity:.7}]}>
    <View style={{height:126,borderRadius:12,backgroundColor:C.soft,overflow:'hidden',justifyContent:'flex-end',padding:8}}>
      <PhotoBackdrop id={pictureFor(title)} opacity={1}/>
      <View style={{backgroundColor:C.gold,borderRadius:10,alignSelf:'flex-start',paddingHorizontal:9,paddingVertical:5}}>
        <Text style={{fontWeight:'800',fontSize:18,color:C.ink}}>{mark}</Text>
      </View>
    </View>
    <Text style={S.h3}>{title}</Text><Text style={S.sub}>{detail}</Text><Text style={{color:C.accent,fontWeight:'700'}}>Open →</Text>
  </Pressable>;
}
