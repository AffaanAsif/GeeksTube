bool valid(string s) {
    map<char, char> pairs = {{')', '('}, {']', '['}, {'}', '{'}}; //@2
    stack<char> open; //@3
    for (int i = 0; i < s.size(); i++) { //@4
        char ch = s[i]; //@5
        if (!pairs.count(ch)) //@6
            open.push(ch); //@7
        else { //@8
            if (open.empty() || open.top() != pairs[ch])
                return false; //@9
            open.pop();
        }
    }
    return open.empty(); //@10
}
--- show(valid("{[()]}()"));
