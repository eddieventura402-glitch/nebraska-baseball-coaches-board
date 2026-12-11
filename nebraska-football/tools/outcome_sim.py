import json,random,statistics as st
random.seed(7)
# Tier outcome model: DESIGN ESTIMATES, tuned so averages land near sourced NFL numbers
# (yards/carry 4.2-4.44, net yards/pass play 6.0, sack rate ~6.9%, INT ~2.2%, run share ~39.6%)
TIERS={
 #       run yard mean, sd,  pass yard mean(completed+inc), sd, completion base, sack%, int%, fumble%, big(15+)
 "BW": {"run_mu":8.0,"run_sd":5.0,"pass_mu":12.7,"pass_sd":9.0,"comp":0.78,"sack":0.03,"int":0.010,"fum":0.006,"expl":0.20},
 "W":  {"run_mu":6.0,"run_sd":4.5,"pass_mu":9.7,"pass_sd":8.0,"comp":0.72,"sack":0.05,"int":0.015,"fum":0.007,"expl":0.12},
 "N":  {"run_mu":4.3,"run_sd":4.0,"pass_mu":7.0,"pass_sd":7.5,"comp":0.65,"sack":0.069,"int":0.022,"fum":0.008,"expl":0.08},
 "L":  {"run_mu":2.5,"run_sd":3.5,"pass_mu":4.4,"pass_sd":7.0,"comp":0.55,"sack":0.10,"int":0.032,"fum":0.010,"expl":0.05},
 "D":  {"run_mu":0.8,"run_sd":3.0,"pass_mu":2.1,"pass_sd":6.0,"comp":0.45,"sack":0.15,"int":0.050,"fum":0.014,"expl":0.03},
}
def sim(tier,kind,n=200000,rating_shift=0.0):
    t=TIERS[tier]; ys=[];sack=ints=fum=big=first=0;ts=[]
    for _ in range(n):
        if kind=="pass" and random.random()<t["sack"]:
            y=-random.uniform(3,9); sack+=1
        elif kind=="pass":
            r=random.random()
            if r<t["int"]: ints+=1; ys_add=0; y=0; ints_flag=1
            elif r<t["int"]+t["fum"]: fum+=1; y=random.gauss(2,2)
            elif random.random()<t["comp"]+rating_shift:
                y=max(-3,random.gauss(t["pass_mu"]/(t["comp"]),t["pass_sd"]))
            else: y=0
        else:
            if random.random()<t["fum"]: fum+=1
            y=random.gauss(t["run_mu"],t["run_sd"])
        y+=rating_shift*10 if kind=="run" else 0
        y=round(y); ys.append(y)
        if y>=15: big+=1
    return {"mean_yards":round(st.mean(ys),2),"median_yards":st.median(ys),"sack_rate":round(sack/n,3),"int_rate":round(ints/n,3),"fumble_rate":round(fum/n,3),"explosive_15plus_rate":round(big/n,3),
            "p_loss_of_yards":round(sum(1 for y in ys if y<0)/n,3),"p_no_gain":round(sum(1 for y in ys if y==0)/n,3),"p_10plus":round(sum(1 for y in ys if y>=10)/n,3)}
out={}
for k in ["pass","run"]:
    out[k]={tier:sim(tier,k) for tier in TIERS}
print(json.dumps(out,indent=1))
json.dump(out,open('/tmp/simout.json','w'))
