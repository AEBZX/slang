value boolean{
    operation && (a:boolean,b:boolean)=>boolean{
        if(!a)return false;
        return a&b;
    }
    operation || (a:boolean,b:boolean)=>boolean{
        if(a)return a;
        return a|b;
    }
    operation != (a:boolean,b:boolean)=>boolean{
        return !(a==b);
    }
}