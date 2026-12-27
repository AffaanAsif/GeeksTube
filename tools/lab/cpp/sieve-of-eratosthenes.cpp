vector<int> sieve(int n) {
    vector<bool> prime(n + 1, true); //@2
    prime[0] = prime[1] = false;
    int p = 2; //@3
    while (p * p <= n) { //@4
        if (prime[p]) //@5
            for (int m = p * p; m <= n; m += p) //@6
                prime[m] = false; //@7
        p++; //@8
    }
    vector<int> found; //@9
    for (int i = 0; i <= n; i++)
        if (prime[i])
            found.push_back(i);
    return found;
}
--- show(sieve(24));
