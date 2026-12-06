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
        assign: operation '=' (self:string&, data:number[])=>void{
            self.data=[];
            self.length=0;
            foreach(c:data){
                self.data[self.length]=c;
                self.length=self.length+1;
            }
        }
        assign: operation '=' (self:string&, data:number)=>void{
            self.data=[];
            self.length=1;
            self.data[0]=data;
        }
        assign: operation '=' (self:string&, data:string)=>void{
            self.data=[];
            self.length=0;
            foreach(c:data.data){
                self.data[self.length]=c;
                self.length=self.length+1;
            }
        }
        concat: operation '+' (self:string&, data:number[])=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:self.data){ ret[n]=c; n=n+1; }
            foreach(c:data){ ret[n]=c; n=n+1; }
            return new string(ret);
        }
        concat: operation '+' (self:string&, data:number)=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:self.data){ ret[n]=c; n=n+1; }
            ret[n]=data;
            return new string(ret);
        }
        concat: operation '+' (self:string&, data:string)=>string{
            var ret:number[]=[];
            var n:number=0;
            foreach(c:self.data){ ret[n]=c; n=n+1; }
            foreach(c:data.data){ ret[n]=c; n=n+1; }
            return new string(ret);
        }
        append: operation '+=' (self:string&, data:string)=>void{
            foreach(c:data.data){
                self.data[self.length]=c;
                self.length=self.length+1;
            }
        }
        append: operation '+=' (self:string&, data:number)=>void{
            self.data[self.length]=data;
            self.length=self.length+1;
        }
    }
}
