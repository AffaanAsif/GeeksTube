int climb(int n) {
    vector<int> ways = {1, 1}; //@2
    for (int i = 2; i <= n; i++) //@3
        ways.push_back(ways[i - 1] + ways[i - 2]); //@4
    return ways[n]; //@5
}
--- show(climb(6));
