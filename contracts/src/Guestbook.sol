// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface ISouvenirs {
    function mint(address to, uint256 id, uint256 amount) external;
}

/// @title Qali's Guestbook
/// @notice The first destination: a visitor signs with a short note and takes home one souvenir.
///         One souvenir per visitor; the note is kept in the event log only.
contract Guestbook {
    event Signed(address indexed visitor, uint256 indexed number, string note);

    ISouvenirs public immutable souvenirs;
    uint256 public immutable souvenirId;
    uint256 public visits;
    mapping(address => bool) public signed;

    error AlreadySigned();
    error NoteTooLong();

    constructor(ISouvenirs souvenirs_, uint256 souvenirId_) {
        souvenirs = souvenirs_;
        souvenirId = souvenirId_;
    }

    function sign(string calldata note) external returns (uint256 number) {
        if (signed[msg.sender]) revert AlreadySigned();
        if (bytes(note).length > 140) revert NoteTooLong();
        signed[msg.sender] = true;
        number = ++visits;
        emit Signed(msg.sender, number, note);
        souvenirs.mint(msg.sender, souvenirId, 1);
    }
}
