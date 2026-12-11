std:module{
    public static sync string:class{
        public unstatic sync data:number[];
        public unstatic sync length:number;
        public unstatic sync constructor:void(data:number[]){
            this.data=[];
            this.length=0;
            foreach(c:data){
                this.data[this.length]=c;
                this.length=this.length+1;
            }
        }
        public unstatic sync size:number(){ return this.length; }
        public unstatic sync toArray:number[](){ return this.data; }
        assign: operation '=' (data:number[])=>void{
            this.data=[];
            this.length=0;
            foreach(c:data){
                this.data[this.length]=c;
                this.length=this.length+1;
            }
        }
        assign: operation '=' (data:number)=>void{
            this.data=[];
            this.length=1;
            this.data[0]=data;
        }
        assign: operation '=' (data:string)=>void{
            this.data=[];
            this.length=0;
            foreach(c:data.data){
                this.data[this.length]=c;
                this.length=this.length+1;
            }
        }
        concat: operation '+' (data:number[])=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:this.data){ ret[n]=c; n=n+1; }
            foreach(c:data){ ret[n]=c; n=n+1; }
            return new string(ret);
        }
        concat: operation '+' (data:number)=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:this.data){ ret[n]=c; n=n+1; }
            ret[n]=data;
            return new string(ret);
        }
        concat: operation '+' (data:string)=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:this.data){ ret[n]=c; n=n+1; }
            foreach(c:data.data){ ret[n]=c; n=n+1; }
            return new string(ret);
        }
        append: operation '+=' (data:string)=>void{
            foreach(c:data.data){
                this.data[this.length]=c;
                this.length=this.length+1;
            }
        }
        append: operation '+=' (data:number)=>void{
            this.data[this.length]=data;
            this.length=this.length+1;
        }
    }
}
