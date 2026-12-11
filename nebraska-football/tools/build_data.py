import csv,json,re
A='/workspace/arcade/'; D='data/'
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
# formations
fm=json.load(open(A+'formations.json'))
formations=[{"id":f[0],"name":f[1],"description":f[2],"source":f[3]} for f in fm]
json.dump({"status":"Formations are real and sourced. Eligibility of concepts by formation is in formation-grid.csv (design judgment).","formations":formations},open(D+'formations.json','w'),indent=2)
fids=[f['id'] for f in formations]
# concepts
cs=json.load(open(A+'concepts.json'))
grid={r['concept']:r for r in csv.DictReader(open(A+'formation-grid.csv'))}
gcols=list(csv.DictReader(open(A+'formation-grid.csv')).fieldnames)[2:-1]
def is_pass(fam): return any(k in fam.lower() for k in ['pass','quick','intermediate','deep','screen','dropback'])
def is_run(fam): return any(k in fam.lower() for k in ['run','option'])
plays=[]
for cid,name,fam,src in cs:
    g=None
    for k in grid:
        if k.strip()==name.strip(): g=grid[k]
    forms=[]
    if g:
        for fid,col in zip(fids,gcols):
            if (g[col] or '').strip().upper().startswith('Y'): forms.append(fid)
    trick='trick' in fam.lower()
    st=('special_teams' if 'special' in fam.lower() or name in('Swinging Gate (2-point)',) else 'trick' if trick else ('option' if 'option' in fam.lower() else 'run' if is_run(fam) else 'pass'))
    variants=["flip"]
    if st in('pass',): variants+=["play-action","hot_route","rpo"]
    if st in('run','option'): variants+=["motion"]
    if st=='option': variants+=["rpo"]
    tags=[slug(fam)]
    plays.append({"id":cid,"concept":name,"family":fam,"play_type":st,"formations":forms,"variants":variants if st!='special_teams' else [],"tags":tags,"source":src,
      "starter_level_1": name in ["Inside Zone","Outside Zone (Stretch)","Power","Draw","QB Sneak","Slant-Flat","Mesh","Smash","Four Verticals","Flood","RB Screen","Play-Action Deep Shot"]})
names_in_grid=set(grid)
missing=[p['concept'] for p in plays if not p['formations'] and not any(k.strip()==p['concept'].strip() for k in names_in_grid)]
print('concepts not in grid:',missing)
json.dump({"status":"48 concepts (21 original + 27 new). Formation eligibility = design judgment (see formation-grid.csv). Variants are design options.","variants_legend":{"flip":"mirror left/right","motion":"pre-snap motion added","rpo":"run-pass option tag","hot_route":"one receiver can change route pre-snap (audible)","play-action":"run fake before the pass"},"plays":plays},open(D+'plays.json','w'),indent=2)
