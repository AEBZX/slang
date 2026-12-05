std:module{
    public static stdout:out=new out(1);
    public static stdin:in=new in(true);
    public unstatic sync print:void(str:number[]){
        vm('in',0,str);
    }
    public unstatic sync input:void(str:number[]&){
        vm('out',1);
        vm(out,&str);
    }
    public static sync in:class{
        private sync_in:boolean;
        public unstatic sync constructor:void(sync_in:boolean){
            this.sync_in=sync_in;
        }
        public operation >> (str:number[]&)=>in&{
            if(this.sync_in)
                stdout.flush();
            input(str);
            return this;
        }
    }
    public static sync out:class{
        private size:number;
        private data:array<number>;
        public unstatic sync constructor:void(size:number){
            this.size=size;
            this.data=new array<number>();
        }
        public unstatic flush:void(){
            print(this.data);
            this.data.clear();
        }
        public operation << (data:string)=>out&{
            for(ls:data)
                this.data.push(ls);
            if(this.data.size()>=this.size)
                this.flush();
            return this;
        }
    }
}