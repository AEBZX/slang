value boolean{
    public sync operation && (a:boolean,b:boolean)=>boolean{
        if(!a)return false;
        return a&b;
    }
    public sync operation || (a:boolean,b:boolean)=>boolean{
        if(a)return a;
        return a|b;
    }
    public sync operation != (a:boolean,b:boolean)=>boolean{
        return !(a==b);
    }
}