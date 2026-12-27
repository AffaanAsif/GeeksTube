void dfs(map<char, vector<char>>& graph, char node,
         set<char>& seen, vector<char>& order) {
    seen.insert(node); //@2
    order.push_back(node); //@3
    for (char n : graph[node]) //@4
        if (!seen.count(n)) //@5
            dfs(graph, n, seen, order); //@6
} //@7
--- map<char,vector<char>> g={{'A',{'B','C'}},{'B',{'A','D','E'}},{'C',{'A','F'}},{'D',{'B'}},{'E',{'B','F'}},{'F',{'C','E'}}}; set<char> s; vector<char> o; dfs(g,'A',s,o); show(o);
