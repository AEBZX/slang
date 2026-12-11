std:module{
    public static sync out:class{
        public size:number;
        public count:number;
        public data:number[];
        public unstatic sync constructor:void(size:number){
            this.size=size;
            this.count=0;
            this.data=[];
        }
        public unstatic sync flush:void(){
            vm('in',0,this.data,0);
            this.data=[];
            this.count=0;
        }
        put: operation '<<' (data:number[])=>out&{
            foreach(c:data){
                this.data[this.count]=c;
                this.count=this.count+1;
            }
            if(!(this.count<this.size))this.flush();
            return this;
        }
    }
    public static sync in:class{
        public sync_in:boolean;
        public unstatic sync constructor:void(sync_in:boolean){
            this.sync_in=sync_in;
        }
        get: operation '>>' (data:number[]&)=>in&{
            vm('in',1,0,0);
            vm('out',0,data,0);
            return this;
        }
    }
    public static stdout:out=new out(1);
    public static stdin:in=new in(true);
}
