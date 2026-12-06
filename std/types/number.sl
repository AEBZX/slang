std:module{
    public static sync bigint:class{
        public unstatic sync flag:boolean=true;
        public unstatic sync _data:number[];
        public unstatic sync _len:number;
        public unstatic sync constructor:void(){
            this._data=[];
            this._len=0;
            this.flag=true;
        }
        public unstatic sync constructor:void(v:number){
            this._data=[];
            this._len=0;
            this.flag=true;
            if(v<0){
                this.flag=false;
                v=-v;
            }
            while(v>0){
                this._data[this._len]=v%32768;
                this._len=this._len+1;
                v=v/32768;
            }
        }
        public unstatic sync constructor:void(v:number[]){
            this._data=[];
            this._len=0;
            foreach(x:v){
                this._data=this._data;
                this._data[this._len]=x;
                this._len=this._len+1;
            }
            this.flag=true;
            this._norm();
        }
        public unstatic sync constructor:void(o:bigint){
            this._data=[];
            this._len=0;
            foreach(x:o._data){
                this._data[this._len]=x;
                this._len=this._len+1;
            }
            this.flag=o.flag;
            this._norm();
        }
        public unstatic sync _norm:void(){
            while(this._len>0){
                if(this._data[this._len-1]!=0)break;
                this._len=this._len-1;
            }
            if(this._len==0)
                this.flag=true;
        }
        public unstatic sync _cmpAbs:number(o:bigint){
            if(this._len>o._len)return 1;
            if(this._len<o._len)return -1;
            var i:number=this._len-1;
            while(!(i<0)){
                if(this._data[i]>o._data[i])return 1;
                if(this._data[i]<o._data[i])return -1;
                i=i-1;
            }
            return 0;
        }
        public unstatic sync _addAbs:bigint(o:bigint){
            var r:bigint=new bigint();
            var n:number=this._len;
            if(o._len>n)n=o._len;
            var carry:number=0;
            var i:number=0;
            while(i<n){
                var s:number=carry;
                if(i<this._len)s=s+this._data[i];
                if(i<o._len)s=s+o._data[i];
                r._data[r._len]=s%32768;
                r._len=r._len+1;
                carry=s/32768;
                i=i+1;
            }
            if(carry>0){
                r._data[r._len]=carry;
                r._len=r._len+1;
            }
            r._norm();
            return r;
        }
        public unstatic sync _subAbs:bigint(o:bigint){
            var r:bigint=new bigint();
            var borrow:number=0;
            var i:number=0;
            while(i<this._len){
                var s:number=this._data[i]-borrow;
                if(i<o._len)s=s-o._data[i];
                if(s<0){
                    s=s+32768;
                    borrow=1;
                }else borrow=0;
                r._data[r._len]=s;
                r._len=r._len+1;
                i=i+1;
            }
            r._norm();
            return r;
        }
        public unstatic sync abs:bigint(){
            var r:bigint=new bigint(this);
            r.flag=true;
            return r;
        }
        public unstatic sync _neg:bigint(){
            var r:bigint=new bigint(this);
            if(r._len>0)r.flag=!r.flag;
            return r;
        }
        public unstatic sync _addSigned:bigint(o:bigint){
            if(this.flag==o.flag){
                var r:bigint=this._addAbs(o);
                r.flag=this.flag;
                return r;
            }
            var c:number=this._cmpAbs(o);
            if(c==0)return new bigint();
            if(c>0){
                var r:bigint=this._subAbs(o);
                r.flag=this.flag;
                return r;
            }
            var r:bigint=o._subAbs(this);
            r.flag=o.flag;
            return r;
        }
        public unstatic sync add: operation '+' (self:bigint&, o:bigint)=>bigint{
            return self._addSigned(o);
        }
        public unstatic sync sub: operation '-' (self:bigint&, o:bigint)=>bigint{
            return this._addSigned(o._neg());
        }
        public unstatic sync mul: operation '*' (self:bigint&, o:bigint)=>bigint{
            var r:bigint=new bigint();
            if(this._len==0)return r;
            if(o._len==0)return r;
            var total:number=this._len+o._len;
            var z:number=0;
            while(z<total){
                r._data[r._len]=0;
                r._len=r._len+1;
                z=z+1;
            }
            var i:number=0;
            while(i<this._len){
                var carry:number=0;
                var j:number=0;
                while(j<o._len){
                    var cur:number=r._data[i+j]+this._data[i]*o._data[j]+carry;
                    r._data[i+j]=cur%32768;
                    carry=cur/32768;
                    j=j+1;
                }
                var k:number=i+o._len;
                while(carry>0){
                    var cur:number=r._data[k]+carry;
                    r._data[k]=cur%32768;
                    carry=cur/32768;
                    k=k+1;
                }
                i=i+1;
            }
            r._norm();
            r.flag=this.flag==o.flag;
            if(r._len==0)r.flag=true;
            return r;
        }
        public unstatic sync _bit:boolean(i:number){
            if(i<0)return false;
            var limb:number=i/15;
            if(!(limb<this._len))return false;
            var off:number=i%15;
            var p:number=1;
            var k:number=0;
            while(k<off){
                p=p*2;
                k=k+1;
            }
            return (this._data[limb]/p)%2>0;
        }
        public unstatic sync _setBit:void(i:number){
            var limb:number=i/15;
            while(!(limb<this._len)){
                this._data[this._len]=0;
                this._len=this._len+1;
            }
            var off:number=i%15;
            var p:number=1;
            var k:number=0;
            while(k<off){
                p=p*2;
                k=k+1;
            }
            this._data[limb]=this._data[limb]+p;
        }
        public unstatic sync _shl1:bigint(){
            var r:bigint=new bigint();
            var carry:number=0;
            var i:number=0;
            while(i<this._len){
                var v:number=this._data[i]*2+carry;
                r._data[r._len]=v%32768;
                r._len=r._len+1;
                carry=v/32768;
                i=i+1;
            }
            if(carry>0){
                r._data[r._len]=carry;
                r._len=r._len+1;
            }
            r._norm();
            r.flag=this.flag;
            return r;
        }
        public unstatic sync _addSmall:bigint(v:number){
            var r:bigint=new bigint(this);
            if(r._len==0){
                r._data[0]=0;
                r._len=1;
            }
            r._data[0]=r._data[0]+v;
            var i:number=0;
            while(i<r._len-1){
                if(r._data[i]<32768)break;
                r._data[i]=r._data[i]-32768;
                r._data[i+1]=r._data[i+1]+1;
                i=i+1;
            }
            if(!(r._data[r._len-1]<32768)){
                r._data[r._len-1]=r._data[r._len-1]-32768;
                r._data[r._len]=1;
                r._len=r._len+1;
            }
            r._norm();
            return r;
        }
        public unstatic sync _divMod:bigint[](o:bigint){
            var q:bigint=new bigint();
            var r:bigint=new bigint();
            var ret:bigint[]=[];
            if(o._len==0){
                ret[0]=q;
                ret[1]=r;
                return ret;
            }
            var bit:number=this._len*15-1;
            while(!(bit<0)){
                r=r._shl1();
                if(this._bit(bit))r=r._addSmall(1);
                if(!(r._cmpAbs(o)<0)){
                    r=r._subAbs(o);
                    q._setBit(bit);
                }
                bit=bit-1;
            }
            q._norm();
            r._norm();
            ret[0]=q;
            ret[1]=r;
            return ret;
        }
        public unstatic sync div: operation '/' (self:bigint&, o:bigint)=>bigint{
            var dm:bigint[]=this.abs()._divMod(o.abs());
            var q:bigint=dm[0];
            q.flag=this.flag==o.flag;
            if(q._len==0)q.flag=true;
            return q;
        }
        public unstatic sync mod: operation '%' (self:bigint&, o:bigint)=>bigint{
            var dm:bigint[]=this.abs()._divMod(o.abs());
            var r:bigint=dm[1];
            r.flag=this.flag;
            if(r._len==0)r.flag=true;
            return r;
        }
        public unstatic sync _lt:boolean(o:bigint){
            if(!(this.flag==o.flag))return !this.flag;
            if(this.flag){
                var c:number=this._cmpAbs(o);
                if(c!=0)return c<0;
                return false;
            }
            var c:number=this._cmpAbs(o);
            return c>0;
        }
        public unstatic sync lt: operation '<' (self:bigint&, o:bigint)=>boolean{
            return this._lt(o);
        }
        public unstatic sync eq: operation '==' (self:bigint&, o:bigint)=>boolean{
            if(!(this.flag==o.flag))return false;
            var c:number=this._cmpAbs(o);
            return c==0;
        }
        public unstatic sync gt: operation '>' (self:bigint&, o:bigint)=>boolean{
            return o._lt(this);
        }
        public unstatic sync toNumber:number(){
            var r:number=0;
            var i:number=this._len-1;
            while(!(i<0)){
                r=r*32768+this._data[i];
                i=i-1;
            }
            if(!this.flag)r=-r;
            return r;
        }
    }

    public static sync bignum:class{
        public unstatic sync flag:boolean=true;
        public unstatic sync _data:number[];
        public unstatic sync _len:number;
        public unstatic sync _frac:number[];
        public unstatic sync constructor:void(){
            this._data=[];
            this._len=0;
            this._frac=[];
            var k:number=0;
            while(k<3){
                this._frac[k]=0;
                k=k+1;
            }
            this.flag=true;
        }
        public unstatic sync constructor:void(v:number){
            var b:bigint=new bigint(v);
            this._data=[];
            this._len=0;
            var i:number=0;
            while(i<b._len){
                this._data[i]=b._data[i];
                i=i+1;
            }
            this._len=b._len;
            this._frac=[];
            var k:number=0;
            while(k<3){
                this._frac[k]=0;
                k=k+1;
            }
            this.flag=b.flag;
        }
        public unstatic sync constructor:void(i:number[],f:number[]){
            this._data=[];
            this._len=0;
            foreach(x:i){
                this._data[this._len]=x;
                this._len=this._len+1;
            }
            this._frac=[0,0,0];
            var k:number=0;
            foreach(x:f){
                if(k<3)this._frac[k]=x;
                k=k+1;
            }
            this.flag=true;
        }
        public unstatic sync constructor:void(v:bigint){
            this._data=[];
            this._len=0;
            var i:number=0;
            while(i<v._len){
                this._data[i]=v._data[i];
                i=i+1;
            }
            this._len=v._len;
            this._frac=[];
            var k:number=0;
            while(k<3){
                this._frac[k]=0;
                k=k+1;
            }
            this.flag=v.flag;
        }
        public unstatic sync constructor:void(o:bignum){
            this._data=[];
            this._len=0;
            var i:number=0;
            while(i<o._len){
                this._data[i]=o._data[i];
                i=i+1;
            }
            this._len=o._len;
            this._frac=[];
            var k:number=0;
            while(k<3){
                this._frac[k]=o._frac[k];
                k=k+1;
            }
            this.flag=o.flag;
        }
        public unstatic sync _fracZero:boolean(){
            var k:number=0;
            while(k<3){
                if(this._frac[k]!=0)return false;
                k=k+1;
            }
            return true;
        }
        public unstatic sync _isZero:boolean(){
            if(this._len!=0)return false;
            return this._fracZero();
        }
        public unstatic sync _scaled:bigint(){
            var factor:bigint=new bigint([0,0,0,1]);
            var i:bigint=new bigint(this._data);
            var fr:number[]=[this._frac[2],this._frac[1],this._frac[0]];
            var f:bigint=new bigint(fr);
            var r:bigint=i*factor;
            r=r+f;
            return r;
        }
        public unstatic sync _signedScaled:bigint(){
            var s:bigint=this._scaled();
            if(this._isZero())s.flag=true; else s.flag=this.flag;
            return s;
        }
        public unstatic sync _split:void(v:bigint,neg:boolean){
            var a:bigint=v.abs();
            var factor:bigint=new bigint([0,0,0,1]);
            var q:bigint=a/factor;
            var r:bigint=a%factor;
            this._data=[];
            this._len=0;
            var i:number=0;
            while(i<q._len){
                this._data[i]=q._data[i];
                i=i+1;
            }
            this._len=q._len;
            this._frac=[];
            var k:number=0;
            while(k<3){
                var src:number=2-k;
                if(src<r._len)this._frac[k]=r._data[src]; else this._frac[k]=0;
                k=k+1;
            }
            this.flag=true;
            if(this._len!=0)this.flag=!neg;
            else if(!this._fracZero())this.flag=!neg;
        }
        public unstatic sync abs:bignum(){
            var r:bignum=new bignum(this);
            r.flag=true;
            return r;
        }
        public unstatic sync _neg:bignum(){
            var r:bignum=new bignum(this);
            if(!r._isZero())r.flag=!r.flag;
            return r;
        }
        public unstatic sync _add:bignum(o:bignum){
            var a:bigint=this._signedScaled();
            var b:bigint=o._signedScaled();
            var s:bigint=a+b;
            var r:bignum=new bignum();
            r._split(s,!s.flag);
            return r;
        }
        public unstatic sync add: operation '+' (self:bignum&, o:bignum)=>bignum{
            return this._add(o);
        }
        public unstatic sync sub: operation '-' (self:bignum&, o:bignum)=>bignum{
            return this._add(o._neg());
        }
        public unstatic sync mul: operation '*' (self:bignum&, o:bignum)=>bignum{
            var a:bigint=this._scaled();
            var b:bigint=o._scaled();
            var factor:bigint=new bigint([0,0,0,1]);
            var t:bigint=a*b;
            var p:bigint=t/factor;
            var r:bignum=new bignum();
            var neg:boolean=this.flag==o.flag;
            r._split(p,!neg);
            return r;
        }
        public unstatic sync div: operation '/' (self:bignum&, o:bignum)=>bignum{
            var a:bigint=this._scaled();
            var b:bigint=o._scaled();
            var factor:bigint=new bigint([0,0,0,1]);
            var t:bigint=a*factor;
            var p:bigint=t/b;
            var r:bignum=new bignum();
            var neg:boolean=this.flag==o.flag;
            r._split(p,!neg);
            return r;
        }
        public unstatic sync _lt:boolean(o:bignum){
            var a:bigint=this._signedScaled();
            var b:bigint=o._signedScaled();
            return a<b;
        }
        public unstatic sync lt: operation '<' (self:bignum&, o:bignum)=>boolean{
            return this._lt(o);
        }
        public unstatic sync eq: operation '==' (self:bignum&, o:bignum)=>boolean{
            var a:bigint=this._signedScaled();
            var b:bigint=o._signedScaled();
            return a==b;
        }
        public unstatic sync gt: operation '>' (self:bignum&, o:bignum)=>boolean{
            return o._lt(this);
        }
        public unstatic sync toNumber:number(){
            var b:bigint=new bigint(this._data);
            var n:number=b.toNumber();
            if(!this.flag)n=-n;
            return n;
        }
    }
}
