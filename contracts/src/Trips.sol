// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IPassport {
    function stampOf(address explorer, address place) external view returns (uint64 at, uint64 visitor);
}

/// @title Qali's Trips
/// @notice What a Qali brings home from a place whose builder claimed it on Qalibre.
///         Only a Qali that has already stamped the place in its Passport can bring something home, once.
///         It gets the place's souvenir (an ERC-1155 token whose id is the place's address, free to trade),
///         and, if the builder set one, Qali's visit calls the builder's own function with the Qali's address,
///         for example a free mint. That call is made by this contract, never by the Qali's account, so a
///         builder's contract can never get an approval or a transfer out of anyone's Qali.
///         Qalibre registers each claimed place after checking the builder's signature; it cannot mint,
///         move or take back anyone's souvenirs.
contract Trips {
    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);
    event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event PlaceSet(address indexed place, bool souvenir, address target, bytes4 selector);
    event Brought(address indexed explorer, address indexed place, uint256 visitor, bool souvenir, bool action);
    event OwnerChanged(address indexed owner);

    struct Place {
        bool souvenir;
        address target;
        bytes4 selector;
    }

    IPassport public immutable passport;
    address public owner;
    string private _uri;
    mapping(address => Place) public places;
    mapping(address => mapping(address => bool)) public brought;
    mapping(address => mapping(uint256 => uint256)) public balanceOf;
    mapping(address => mapping(address => bool)) public isApprovedForAll;

    /// @notice Gas the builder's function may use. Enough for a mint, not for anything heavy.
    uint256 public constant ACTION_GAS = 300_000;

    error NotOwner();
    error NotStamped();
    error AlreadyBrought();
    error NotAuthorized();
    error LengthMismatch();
    error ZeroAddress();

    constructor(IPassport passport_, address owner_, string memory uri_) {
        passport = passport_;
        owner = owner_;
        _uri = uri_;
        emit OwnerChanged(owner_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setOwner(address owner_) external onlyOwner {
        owner = owner_;
        emit OwnerChanged(owner_);
    }

    /// @notice Register what a claimed place gives: its souvenir, and optionally one function on the builder's contract.
    function setPlace(address place, bool souvenir, address target, bytes4 selector) external onlyOwner {
        if (place == address(0)) revert ZeroAddress();
        places[place] = Place(souvenir, target, selector);
        emit PlaceSet(place, souvenir, target, selector);
    }

    /// @notice Called by a Qali right after it stamped `place`: takes home what the place gives.
    function bring(address place) external returns (bool action) {
        (uint64 at, uint64 visitor) = passport.stampOf(msg.sender, place);
        if (at == 0) revert NotStamped();
        if (brought[msg.sender][place]) revert AlreadyBrought();
        brought[msg.sender][place] = true;
        Place memory p = places[place];
        if (p.souvenir) {
            uint256 id = uint256(uint160(place));
            ++balanceOf[msg.sender][id];
            emit TransferSingle(msg.sender, address(0), msg.sender, id, 1);
        }
        if (p.target != address(0)) {
            (action,) = p.target.call{gas: ACTION_GAS}(abi.encodeWithSelector(p.selector, msg.sender));
        }
        emit Brought(msg.sender, place, visitor, p.souvenir, action);
    }

    // ERC-1155: souvenirs can be traded between anyone.

    function uri(uint256) external view returns (string memory) {
        return _uri;
    }

    function setApprovalForAll(address operator, bool approved) external {
        isApprovedForAll[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes calldata data) external {
        if (msg.sender != from && !isApprovedForAll[from][msg.sender]) revert NotAuthorized();
        if (to == address(0)) revert ZeroAddress();
        balanceOf[from][id] -= amount;
        balanceOf[to][id] += amount;
        emit TransferSingle(msg.sender, from, to, id, amount);
        if (to.code.length != 0 && IERC1155Receiver(to).onERC1155Received(msg.sender, from, id, amount, data) != IERC1155Receiver.onERC1155Received.selector) revert NotAuthorized();
    }

    function safeBatchTransferFrom(address from, address to, uint256[] calldata ids, uint256[] calldata amounts, bytes calldata data) external {
        if (ids.length != amounts.length) revert LengthMismatch();
        if (msg.sender != from && !isApprovedForAll[from][msg.sender]) revert NotAuthorized();
        if (to == address(0)) revert ZeroAddress();
        for (uint256 i; i < ids.length; ++i) {
            balanceOf[from][ids[i]] -= amounts[i];
            balanceOf[to][ids[i]] += amounts[i];
        }
        emit TransferBatch(msg.sender, from, to, ids, amounts);
        if (to.code.length != 0 && IERC1155Receiver(to).onERC1155BatchReceived(msg.sender, from, ids, amounts, data) != IERC1155Receiver.onERC1155BatchReceived.selector) revert NotAuthorized();
    }

    function balanceOfBatch(address[] calldata owners, uint256[] calldata ids) external view returns (uint256[] memory out) {
        if (owners.length != ids.length) revert LengthMismatch();
        out = new uint256[](owners.length);
        for (uint256 i; i < owners.length; ++i) out[i] = balanceOf[owners[i]][ids[i]];
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 || id == 0xd9b67a26 || id == 0x0e89341c;
    }
}

interface IERC1155Receiver {
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external returns (bytes4);
    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external returns (bytes4);
}
