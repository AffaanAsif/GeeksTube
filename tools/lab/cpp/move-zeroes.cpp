vector<int> moveZeroes(vector<int> a) {
    int put = 0; //@2
    for (int i = 0; i < a.size(); i++) { //@3
        if (a[i] != 0) { //@4
            swap(a[put], a[i]); //@5
            put++; //@6
        }
    }
    return a; //@7
}
--- show(moveZeroes({0,1,0,3,12}));
