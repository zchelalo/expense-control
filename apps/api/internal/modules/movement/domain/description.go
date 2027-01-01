package domain

type Description struct{ value string }

func NewDescription(v string) (Description, error) {
	return Description{value: v}, nil
}

func (d Description) String() string { return d.value }
