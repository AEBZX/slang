value number{
}
std:module{
    public unstatic bigint:class{
        public static sync max:number=2147483647;
        public static sync min:number=-2147483648;
        //正负
        private unstatic sync flag:boolean=true;
        public unstatic sync _data:array<number>;
        public unstatic sync construction:void(v:number[]){
            this._data=v;
            this.flag=true;
        }
        public unstatic sync construction:void(v:bigint){
            this=v;
        }
        public unstatic sync operation = (v:bigint)=>void{
            this=v;
        }
        public unstatic sync operation = (v:bigint,air:number)=>void{
            this=v;
        }
        public unstatic sync operation = (v:number[]))=>void{
            this=v;
        }
        public unstatic sync operation = (v:number[],air:number)=>void{
            this=v;
        }
        public unstatic sync abs:bigint(){
            var ret=new bigint(this._data);
            ret.flag=false;
            return ret;
        }
        public unstatic sync operation + (v:bigint)=>{
            if(v<0)return this-v.abs();
            if(v==0)return this;
            var ret:bigint=this;
            ret._data[0]+=v._data[0];
            if(ret._data[1]>0&&v._data[1]>max-ret._data[1])
                ret._data[0]++;
            ret._data[1]+=v._data[1];
            return ret;
        }
        public unstatic sync operation - (v:bigint)=>{
            if(v<0)return this+v.abs();
            if(v==0)return this;
            var ret:bigint=this;
            ret._data[0]-=v._data[0];
            if(ret._data[1]<0&&v._data[1]<min-ret._data[1])
                ret._data[0]--;
            ret._data[1]-=v._data[1];
            if(ret._data[1]<0){
                ret._data[0]--;
                ret._data[1]+=max;
            }
            return ret;
        }
    }
}