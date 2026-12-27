struct Node {
    int val;
    Node* next;
};
Node* reverseList(Node* head) {
    Node* prev = nullptr; //@2
    Node* cur = head;
    while (cur) { //@3
        Node* nxt = cur->next; //@4
        cur->next = prev; //@5
        prev = cur, cur = nxt; //@6
    }
    return prev; //@7
}
--- Node d{4,nullptr},c{3,&d},b{2,&c},a{1,&b}; for(Node*p=reverseList(&a);p;p=p->next) cout<<p->val<<(p->next?" → ":"");
