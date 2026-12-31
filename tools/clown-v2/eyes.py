# 白目と黒目を入れ替える：眼球を古びた象牙色、瞳を黒に（.blend と .glb の材質だけを変更）
import json,struct,bpy,sys
R=float(sys.argv[1]) if len(sys.argv)>1 else 1
EYE,PUP=(.70,.64,.50),(.006,.005,.005)
p='out/clown_v2.glb'; b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; G=json.loads(b[20:20+n]); B=b[28+n:]
for m in G['materials']:
    q=m.setdefault('pbrMetallicRoughness',{})
    if m['name']=='eye': q['baseColorFactor']=[*EYE,1]; q['roughnessFactor']=.38; m['emissiveFactor']=[c*.10 for c in EYE]
    if m['name']=='pupils': q['baseColorFactor']=[*PUP,1]; q['roughnessFactor']=.25; m.pop('emissiveFactor',None); m.pop('extensions',None)
j=json.dumps(G,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B)
bpy.ops.wm.open_mainfile(filepath='/home/claude/clown_v2/out/clown_v2.blend')
for k,c,r,e in(('eye',EYE,.38,.10),('pupils',PUP,.25,0)):
    x=bpy.data.materials[k].node_tree.nodes['Principled BSDF']; x.inputs['Base Color'].default_value=(*c,1); x.inputs['Roughness'].default_value=r; x.inputs['Emission Color'].default_value=(*c,1); x.inputs['Emission Strength'].default_value=e
bpy.ops.wm.save_mainfile(compress=True); print('ok')
