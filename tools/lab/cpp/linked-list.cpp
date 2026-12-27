struct Node {
    int val;
    Node* next = nullptr;
};
struct LinkedList {
    Node* head = nullptr;
    Node* tail = nullptr;
    void append(int val) { //@9
        Node* node = new Node{val}; //@10
        if (head == nullptr) //@11
            head = node; //@12
        else //@13
            tail->next = node; //@14
        tail = node; //@15
    }
    void prepend(int val) { //@16
        Node* node = new Node{val}; //@17
        node->next = head; //@18
        head = node; //@19
    }
    void insertAfter(int target, int val) { //@20
        Node* node = head; //@21
        while (node->val != target) //@22
            node = node->next; //@23
        Node* extra = new Node{val}; //@24
        extra->next = node->next; //@25
        node->next = extra; //@26
    }
    void remove(int target) { //@27
        Node* node = head; //@28
        while (node->next->val != target) //@29
            node = node->next; //@30
        node->next = node->next->next; //@31
    }
};
--- LinkedList l; l.append(10); l.append(20); l.append(30); l.prepend(5); l.insertAfter(10,15); l.remove(20); for(Node*p=l.head;p;p=p->next) cout<<p->val<<(p->next?" → ":"");
