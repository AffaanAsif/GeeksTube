vector<char> bfs(map<char, vector<char>> graph, char start) {
    set<char> seen = {start}; //@4
    queue<char> line;
    line.push(start);
    vector<char> order;
    while (!line.empty()) { //@5
        char node = line.front(); //@6
        line.pop();
        order.push_back(node); //@7
        for (char n : graph[node]) //@8
            if (!seen.count(n)) { //@9
                seen.insert(n); //@10
                line.push(n); //@11
            }
    }
    return order; //@12
}
--- show(bfs({{'A',{'B','C'}},{'B',{'A','D','E'}},{'C',{'A','F'}},{'D',{'B'}},{'E',{'B','F'}},{'F',{'C','E'}}},'A'));
